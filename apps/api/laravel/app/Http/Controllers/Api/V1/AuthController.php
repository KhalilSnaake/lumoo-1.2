<?php

namespace App\Http\Controllers\Api\V1;

use App\Support\AdminConsole;
use App\Support\AddressBook;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Notifications\ConfirmEmailLink;
use App\Notifications\EmailAlreadyRegistered;
use App\Support\DeviceTrust;
use App\Support\LoginThrottle;
use App\Support\PersonName;
use App\Support\PhoneAccounts;
use App\Support\PhoneNumber;
use App\Support\PublicImage;
use App\Support\WaitDelay;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Sleep;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * Comptes et sessions.
 * - Web : session Laravel dans un cookie HttpOnly (le front n'envoie pas `device_name`).
 * - Mobile : jeton personnel Sanctum (le front envoie `device_name`), renvoyé une seule fois.
 */
class AuthController extends Controller
{
    /** Échecs de connexion tolérés pour un même identifiant, toutes IP confondues… */
    public const MAX_LOGIN_FAILURES = 10;

    /** …sur cette durée (secondes). */
    public const LOGIN_FAILURE_WINDOW = 900;

    public static function passwordRule(): Password
    {
        return Password::min(8)->letters()->numbers();
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => PersonName::rules('required'),
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'phone' => ['required', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            'password' => ['required', 'confirmed', self::passwordRule()],
            'address' => ['nullable', 'string', 'max:500'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        // Le rôle n'est jamais lu dans la requête : un compte créé ici est toujours « client ».
        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'phone' => $data['phone'],
            'password' => $data['password'],
            'address' => $data['address'] ?? '',
        ]);

        return $this->startSession($request, $user, 201);
    }

    /**
     * Identifiant + mot de passe. `login` accepte l'e-mail OU le numéro de téléphone ; l'ancien champ
     * `email` reste accepté le temps que les clients soient à jour. Un numéro ne connecte qu'au compte
     * dont il est le numéro VÉRIFIÉ ; sinon même échec générique qu'un mauvais mot de passe.
     */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login' => ['required_without:email', 'nullable', 'string', 'max:254'],
            'email' => ['required_without:login', 'nullable', 'string', 'max:254'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        // L'erreur est rendue sur le champ que le client a envoyé.
        $field = filled($data['login'] ?? null) ? 'login' : 'email';

        // Échecs par identifiant, toutes IP confondues (attaque répartie) : 10 par 15 minutes.
        // Seuls les échecs comptent ; ils sont remis à zéro par une connexion réussie, une
        // réinitialisation du mot de passe ou une connexion par code WhatsApp (LoginThrottle).
        // Compté de la même façon que le compte existe ou non (aucune différence visible).
        $failKey = LoginThrottle::failureKey(self::normalizeLogin((string) $data[$field]));
        $locked = RateLimiter::tooManyAttempts($failKey, self::MAX_LOGIN_FAILURES);

        // Identifiant bloqué : seul un appareil où CE compte s'est déjà connecté (DeviceTrust) peut
        // encore essayer. Sans cette preuve, 429 tout de suite, sans vérifier aucun mot de passe :
        // même réponse, même temps, que le compte existe ou non et que le mot de passe soit bon ou non.
        $trust = $locked ? DeviceTrust::fromRequest($request) : null;
        if ($locked && $trust === null) {
            return $this->tooManyLoginFailures($failKey);
        }

        $user = self::findByLogin((string) $data[$field]);

        // Identifiant inconnu : on calcule quand même un hachage (factice), pour que le temps de
        // réponse ne révèle pas quels comptes existent.
        if (! $user) {
            Hash::check($data['password'], self::dummyHash());
        }
        $ok = $user && self::checkPassword($data['password'], $user);

        if ($locked) {
            // Preuve d'un autre compte, ou trop d'échecs depuis cet appareil (5 par 15 minutes) : 429.
            $deviceKey = 'login-fail-device:'.$trust['d'];
            if (! $user || $user->getKey() !== $trust['u'] || RateLimiter::tooManyAttempts($deviceKey, 5)) {
                return $this->tooManyLoginFailures($failKey);
            }
            if (! $ok) {
                RateLimiter::hit($deviceKey, self::LOGIN_FAILURE_WINDOW);
                throw ValidationException::withMessages([$field => 'Identifiant ou mot de passe incorrect.']);
            }
        } elseif (! $ok) {
            // Même message dans tous les cas : on ne révèle pas quels comptes existent.
            RateLimiter::hit($failKey, self::LOGIN_FAILURE_WINDOW);
            throw ValidationException::withMessages([$field => 'Identifiant ou mot de passe incorrect.']);
        }

        if ($user->blocked) {
            return response()->json(['message' => 'Votre compte est bloqué. Contactez un administrateur.'], 423);
        }

        LoginThrottle::clearFor($user);

        return $this->startSession($request, $user);
    }

    private function tooManyLoginFailures(string $failKey): JsonResponse
    {
        $retryAfter = RateLimiter::availableIn($failKey);

        return response()->json([
            'message' => 'Trop de tentatives de connexion pour cet identifiant. Réessayez '.WaitDelay::human($retryAfter).', ou utilisez « Mot de passe oublié ».',
            'retry_after' => $retryAfter,
        ], 429, ['Retry-After' => $retryAfter]);
    }

    /** E-mail (contient « @ ») ou numéro vérifié (Mali par défaut). Utilisé aussi pour la clé de limite `auth`. */
    public static function normalizeLogin(string $login): string
    {
        $login = trim($login);
        if (str_contains($login, '@')) {
            return strtolower($login);
        }

        return PhoneNumber::normalize($login) ?? strtolower($login);
    }

    private static function findByLogin(string $login): ?User
    {
        $login = self::normalizeLogin($login);

        if (str_contains($login, '@')) {
            return User::where('email', $login)->first();
        }

        return str_starts_with($login, '+223') ? User::findByVerifiedPhone($login) : null;
    }

    /**
     * Connexion par code WhatsApp (sans mot de passe). Le code prouve le numéro : on ouvre le compte
     * dont c'est le numéro VÉRIFIÉ, sinon on crée un compte client lié au numéro (`name` facultatif,
     * utilisé seulement à la création). Réservée aux clients : un admin ou un livreur se connecte
     * avec son identifiant et son mot de passe.
     */
    public function phoneLogin(Request $request): JsonResponse
    {
        $phone = PhoneVerificationController::phone($request);
        $data = $request->validate([
            'code' => ['required', 'string', 'digits:6'],
            // Nom saisi au passage en caisse : sert seulement à la création du compte. Hors format
            // (chiffres, lien…), il est ignoré plutôt que de bloquer la connexion d'un client existant.
            'name' => ['nullable', 'string', 'max:120'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $result = PhoneAccounts::consumeCode($phone, $data['code']);
        if (! $result['verified']) {
            return response()->json([
                'message' => PhoneAccounts::wrongCodeMessage($result['attempts_left']),
                'errors' => ['code' => [PhoneAccounts::wrongCodeMessage($result['attempts_left'])]],
                'attempts_left' => $result['attempts_left'],
            ], 422);
        }

        $user = PhoneAccounts::findOrCreate($phone, PersonName::isValid($data['name'] ?? null) ? PersonName::normalize($data['name']) : null);

        if ($user->role !== User::ROLE_CLIENT) {
            return response()->json([
                'message' => 'La connexion par code est réservée aux clients. Connectez-vous avec votre identifiant et votre mot de passe.',
            ], 403);
        }

        if ($user->blocked) {
            return response()->json(['message' => 'Votre compte est bloqué. Contactez un administrateur.'], 423);
        }

        // Le code WhatsApp prouve le titulaire : ses compteurs d'échecs de connexion sont remis à zéro.
        LoginThrottle::clearFor($user, $request->ip());

        return $this->startSession($request, $user);
    }

    /**
     * Un utilisateur connecté prouve son numéro par code (profil). Si un compte créé par code possède
     * déjà ce numéro, ses commandes sont rattachées à ce compte-ci (voir PhoneAccounts::attachToUser).
     */
    public function verifyPhone(Request $request): UserResource
    {
        $phone = PhoneVerificationController::phone($request);
        $code = $request->validate(['code' => ['required', 'string', 'digits:6']])['code'];

        $result = PhoneAccounts::consumeCode($phone, $code);
        if (! $result['verified']) {
            throw ValidationException::withMessages(['code' => PhoneAccounts::wrongCodeMessage($result['attempts_left'])]);
        }

        return new UserResource(PhoneAccounts::attachToUser($request->user(), $phone));
    }

    public function logout(Request $request): Response
    {
        $token = $request->user()->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        } else {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    public function updateMe(Request $request): UserResource
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => PersonName::rules('sometimes', $user->name),
            // Un compte sans e-mail (créé par code) peut en ajouter un ; il ne se change pas ensuite ici.
            // Pas de Rule::unique : une adresse déjà prise est acceptée en apparence (voir plus bas),
            // sinon le profil servirait à tester quelles adresses ont un compte.
            'email' => ['sometimes', 'nullable', 'string', 'email', 'max:254'],
            'phone' => ['sometimes', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            // Avatar : uniquement une image envoyée à l'API (pas d'URL externe arbitraire).
            'avatar' => ['sometimes', 'nullable', 'string', 'max:500', PublicImage::rule()],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'city' => ['sometimes', 'nullable', 'string', 'max:100'],
            'gps_lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'gps_lng' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
        ]);

        // Un compte sans e-mail (créé par code) en ajoute un : il reste « en attente » (pending_email)
        // jusqu'au clic sur le lien de confirmation reçu à cette adresse. Sinon, n'importe qui pourrait
        // s'approprier l'adresse d'un autre (et, plus tard, son « mot de passe oublié »).
        $sendConfirmation = null;
        if (array_key_exists('email', $data)) {
            $email = $data['email'] === null || $data['email'] === '' ? null : strtolower($data['email']);
            unset($data['email']);
            if ($user->email !== null) {
                if ($email !== $user->email) {
                    throw ValidationException::withMessages(['email' => "Pour changer d'adresse e-mail, contactez Lumoo."]);
                }
            } elseif ($email === null) {
                $user->pending_email = null; // demande annulée
            } elseif ($email !== $user->pending_email) {
                // Limite AVANT toute recherche de l'adresse : 5 adresses par heure et par compte.
                $key = 'email-confirm:'.$user->id;
                if (RateLimiter::tooManyAttempts($key, 5)) {
                    throw ValidationException::withMessages([
                        'email' => "Trop d'e-mails de confirmation envoyés. Réessayez ".WaitDelay::human(RateLimiter::availableIn($key)).'.',
                    ]);
                }
                RateLimiter::hit($key, 3600);
                $user->pending_email = $email;
                $sendConfirmation = $email;
            }
        }

        // Numéro vérifié : il ne se remplace que par un nouveau code (POST /auth/me/phone), sinon le
        // compte perdrait sa connexion par code. Le même numéro, écrit autrement, est ignoré.
        if (array_key_exists('phone', $data) && $user->hasVerifiedPhone()) {
            if (PhoneNumber::normalize($data['phone']) !== $user->phone) {
                throw ValidationException::withMessages(['phone' => 'Pour changer de numéro, vérifiez le nouveau numéro avec le code reçu sur WhatsApp.']);
            }
            unset($data['phone']);
        }

        $user->fill(array_map(fn ($v) => $v ?? '', array_diff_key($data, ['gps_lat' => 1, 'gps_lng' => 1])));
        if (array_key_exists('gps_lat', $data)) $user->gps_lat = $data['gps_lat'];
        if (array_key_exists('gps_lng', $data)) $user->gps_lng = $data['gps_lng'];
        // Adresse changée depuis le profil : l'adresse par défaut du carnet suit.
        $addressChanged = $user->isDirty(['address', 'city', 'gps_lat', 'gps_lng']);
        $user->save();
        if ($addressChanged) {
            AddressBook::syncFromProfile($user);
        }

        // Adresse déjà utilisée par un autre compte : même réponse (elle apparaît « en attente »), mais
        // c'est un avertissement qui part à cette adresse, pas un lien de confirmation. Les deux mails
        // passent par la file : même temps de réponse.
        if ($sendConfirmation !== null) {
            Notification::route('mail', $sendConfirmation)->notify(
                User::where('email', $sendConfirmation)->exists()
                    ? new EmailAlreadyRegistered()
                    : new ConfirmEmailLink(URL::temporarySignedRoute(
                        'email.confirm',
                        now()->addMinutes(ConfirmEmailLink::MINUTES),
                        ['user' => $user->id, 'hash' => sha1($sendConfirmation)],
                    )),
            );
        }

        return new UserResource($user);
    }

    /**
     * Lien de confirmation de l'e-mail (signé, `ConfirmEmailLink::MINUTES` minutes). `hash` lie le lien
     * à l'adresse demandée : un ancien lien ne confirme pas une adresse saisie depuis. Ouvert dans le
     * navigateur depuis la boîte mail : répond par une page HTML.
     *
     * GET n'enregistre rien : les messageries et antivirus ouvrent les liens tout seuls pour les
     * analyser. Il affiche un bouton qui renvoie la MÊME adresse signée en POST ; c'est le POST
     * (un clic de la personne) qui confirme. Seule donnée du compte sur la page : un indice pour
     * reconnaître le compte demandeur (numéro masqué ou initiale, voir accountHint), avec « Ce n'est
     * pas vous ? Fermez cette page. » : la personne qui reçoit le lien d'un inconnu le comprend.
     */
    public function showEmailConfirmation(Request $request, int $user): Response
    {
        return $this->emailConfirmationState($request, $user)
            ?? $this->confirmationPage('Confirmer votre adresse e-mail', 'Appuyez sur le bouton pour ajouter cette adresse e-mail à votre compte Lumoo.', 200, $request->getRequestUri(), self::accountHint(User::findOrFail($user)));
    }

    public function confirmEmail(Request $request, int $user): Response
    {
        if ($state = $this->emailConfirmationState($request, $user)) {
            return $state;
        }

        $account = User::findOrFail($user);

        try {
            $account->email = $account->pending_email;
            $account->pending_email = null;
            $account->email_verified_at = now();
            $account->save();
        } catch (UniqueConstraintViolationException) {
            return $this->addressTakenPage(); // confirmée au même instant par un autre compte
        }

        return $this->confirmationPage('Adresse confirmée', 'Votre adresse e-mail est confirmée. Vous pouvez maintenant vous connecter avec elle. Vous pouvez fermer cette page.');
    }

    /**
     * Page à afficher si le lien ne peut pas (ou plus) confirmer l'adresse ; null s'il le peut.
     * Les mêmes contrôles servent au GET (affichage du bouton) et au POST (confirmation).
     */
    private function emailConfirmationState(Request $request, int $user): ?Response
    {
        $invalid = fn () => $this->confirmationPage('Lien non valable', "Ce lien de confirmation n'est plus valable. Ajoutez à nouveau votre adresse depuis votre profil Lumoo.", 410);

        $account = User::find($user);
        $hash = (string) $request->query('hash');
        if (! $account) {
            return $invalid();
        }
        if ($account->email !== null && hash_equals(sha1($account->email), $hash)) {
            return $this->confirmationPage('Adresse déjà confirmée', 'Votre adresse e-mail est déjà confirmée. Vous pouvez fermer cette page.');
        }
        if ($account->email !== null || $account->pending_email === null || ! hash_equals(sha1($account->pending_email), $hash)) {
            return $invalid();
        }
        if (User::where('email', $account->pending_email)->exists()) {
            return $this->addressTakenPage();
        }

        return null;
    }

    private function addressTakenPage(): Response
    {
        return $this->confirmationPage('Adresse déjà utilisée', 'Cette adresse e-mail est déjà utilisée par un autre compte Lumoo. Contactez Lumoo si elle est à vous.', 409);
    }

    /**
     * Indice du compte qui a demandé l'ajout de l'adresse : numéro masqué « +223 •• •• 22 33 », sinon
     * l'initiale du nom (une seule lettre : pas de texte libre du demandeur sur une page Lumoo).
     */
    private static function accountHint(User $account): ?string
    {
        if ($masked = PhoneNumber::mask($account->phone)) {
            return 'le compte Lumoo du numéro '.$masked;
        }
        $initial = mb_strtoupper(mb_substr(PersonName::normalize($account->name), 0, 1));

        return preg_match('/^\pL$/u', $initial) ? "le compte Lumoo « {$initial}. »" : null;
    }

    /**
     * $action : adresse (relative, signature comprise) du formulaire de confirmation, ou null (pas de bouton).
     * $hint : indice du compte demandeur (page avec bouton seulement).
     */
    private function confirmationPage(string $title, string $text, int $status = 200, ?string $action = null, ?string $hint = null): Response
    {
        return response()
            ->view('email-confirmation', ['title' => $title, 'text' => $text, 'action' => $action, 'hint' => $hint], $status)
            // Page liée à une adresse signée : jamais en cache (Referer : <meta name="referrer"> de la vue).
            ->header('Cache-Control', 'no-store')
            // Jamais affichée dans un cadre d'un autre site (faire cliquer le bouton à l'insu de la personne).
            ->header('X-Frame-Options', 'DENY')
            ->header('Content-Security-Policy', "frame-ancestors 'none'");
    }

    public function updatePassword(Request $request): Response
    {
        $user = $request->user();
        // Compte créé par code : pas de mot de passe actuel à donner, il en définit un.
        $data = $request->validate([
            'current_password' => [$user->has_password ? 'required' : 'nullable', 'string'],
            'password' => ['required', 'confirmed', self::passwordRule()],
        ]);

        if ($user->has_password && ! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Le mot de passe actuel est incorrect.']);
        }

        $user->password = $data['password'];
        $user->has_password = true;
        $user->save();

        // Les autres appareils connectés sont déconnectés.
        $current = $user->currentAccessToken();
        $user->tokens()
            ->when($current instanceof PersonalAccessToken, fn ($q) => $q->whereKeyNot($current->getKey()))
            ->delete();

        return response()->noContent();
    }

    /** Suppression de son propre compte (exigence Google Play). */
    public function destroyMe(Request $request): Response
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            abort(403, "Un compte administrateur ne peut pas être supprimé depuis l'application.");
        }

        // Le dossier d'un livreur (pièces d'identité, garant) doit rester disponible pour Lumoo :
        // seul un admin peut supprimer un compte livreur.
        if ($user->role === User::ROLE_COURIER) {
            abort(403, 'Pour supprimer un compte livreur, contactez Lumoo.');
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete(); // les commandes passées seront conservées, détachées du compte
        });

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }

    /**
     * Vérifie le mot de passe d'un compte existant, en un temps qui ne dépend pas du coût du hash
     * enregistré (comptes importés de Supabase : bcrypt coût 10, contre 12 configuré).
     *
     * - Bon mot de passe sur un hash d'un autre coût : il est réenregistré au coût configuré
     *   (migration progressive, sans réinitialisation forcée).
     * - Mauvais mot de passe sur un hash moins coûteux : la réponse est complétée par une pause
     *   jusqu'au temps d'une vérification au coût configuré. Le temps de bcrypt est proportionnel
     *   à 2^coût : t(configuré) ≈ t(mesuré) × 2^(configuré − enregistré). Une pause plutôt qu'un
     *   second hachage factice : celui-ci s'ajouterait au premier (coût 10 + coût 12) et le compte
     *   resterait repérable, plus lent cette fois ; la pause, elle, ne consomme pas de processeur.
     */
    private static function checkPassword(#[\SensitiveParameter] string $password, User $user): bool
    {
        $stored = (string) $user->getAuthPassword();
        $started = hrtime(true);
        $ok = Hash::check($password, $stored);
        $elapsedMicro = (hrtime(true) - $started) / 1000;

        if ($ok) {
            if (Hash::needsRehash($stored)) {
                // Écriture directe : le cast « hashed » refuse un hash d'un autre coût, et un
                // changement technique n'a pas à toucher updated_at.
                $hash = Hash::make($password);
                User::whereKey($user->getKey())->toBase()->update(['password' => $hash]);
                $user->setRawAttributes([...$user->getAttributes(), 'password' => $hash], true);
            }

            return true;
        }

        $storedCost = password_get_info($stored)['options']['cost'] ?? null;
        $configuredCost = (int) config('hashing.bcrypt.rounds');
        if (config('hashing.driver') === 'bcrypt' && is_int($storedCost) && $storedCost < $configuredCost) {
            $factor = 2 ** min($configuredCost - $storedCost, 8); // borne : pas de pause démesurée
            Sleep::usleep((int) ($elapsedMicro * ($factor - 1)));
        }

        return false;
    }

    /**
     * Hachage d'un mot de passe aléatoire, au même coût que les vrais. Gardé en cache (PHP-FPM ne
     * garde rien d'une requête à l'autre) : sinon le calcul s'ajouterait au temps de réponse et
     * trahirait justement un email inconnu. La clé suit le coût configuré.
     */
    private static function dummyHash(): string
    {
        return Cache::rememberForever(
            'auth:dummy-hash:'.config('hashing.driver').':'.config('hashing.bcrypt.rounds'),
            fn () => Hash::make(bin2hex(random_bytes(16))),
        );
    }

    private function startSession(Request $request, User $user, int $status = 200): JsonResponse
    {
        // Application mobile (jeton : device_name) : réservée aux clients et aux livreurs.
        // L'administration se fait uniquement dans la console, jamais depuis un téléphone.
        if ($request->filled('device_name') && $user->isAdmin()) {
            abort(403, "Les administrateurs se connectent depuis la console d'administration, pas depuis l'application.");
        }

        // Navigateur : un administrateur n'ouvre de session que dans la console, et la console n'accepte
        // que lui.
        if (! $request->filled('device_name') && AdminConsole::enforced() && $user->isAdmin() !== AdminConsole::isRequest($request)) {
            abort(403, $user->isAdmin()
                ? "Les administrateurs se connectent depuis la console d'administration."
                : 'Cet espace est réservé aux administrateurs.');
        }

        $payload = ['user' => new UserResource($user)];
        // Preuve « appareil connu » (DeviceTrust) : champ pour l'application, cookie HttpOnly pour le site.
        $proof = DeviceTrust::issue($user);

        if ($request->filled('device_name')) {
            $payload['token'] = $user->createToken($request->string('device_name')->limit(100)->toString())->plainTextToken;
            $payload[DeviceTrust::FIELD] = $proof;

            return response()->json($payload, $status);
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate(); // protection contre la fixation de session

        return response()->json($payload, $status)->withCookie(DeviceTrust::cookie($request, $proof));
    }
}
