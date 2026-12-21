<?php

use App\Http\Controllers\Api\V1\AddressController;
use App\Http\Controllers\Api\V1\Admin;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\ContactController;
use App\Http\Controllers\Api\V1\DeliveryController;
use App\Http\Controllers\Api\V1\DeliveryOptionsController;
use App\Http\Controllers\Api\V1\DeviceController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\OnlinePaymentController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\PrivateFileController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Controllers\Api\V1\PhoneVerificationController;
use App\Http\Controllers\Api\V1\UploadController;
use Illuminate\Support\Facades\Route;

/*
| API Lumoo — préfixe /api/v1 (voir bootstrap/app.php).
| Contrat complet, y compris les routes encore à faire : docs/api/CONTRAT_API.md
*/

// ─── Public ───────────────────────────────────────────────────────────────────
Route::get('/products', [CatalogController::class, 'products']);
Route::get('/products/{id}', [CatalogController::class, 'product'])->whereNumber('id');
Route::get('/categories', [CatalogController::class, 'categories']);
Route::get('/ads', [CatalogController::class, 'ads']);
Route::get('/payment-methods', [CatalogController::class, 'paymentMethods']);
// Livraison : quartiers, frais, créneaux et offre en cours (affichage ; POST /orders recalcule tout).
Route::get('/delivery/options', DeliveryOptionsController::class);

// Suivi : ouvert aux invités, fréquence limitée (anti devinette de numéro).
// Passer commande exige une connexion (voir plus bas).
Route::post('/orders/track', [OrderController::class, 'track'])->middleware('throttle:track');

// Rappel de NG Pay quand un paiement réussit (sans compte, non signé : il déclenche seulement une
// vérification auprès de NG Pay).
Route::post('/payments/ngpay/callback', [OnlinePaymentController::class, 'callback'])->middleware('throttle:payment-callback');

// Formulaire de contact et jetons push : ouverts aux invités, fréquence limitée.
Route::post('/contact', [ContactController::class, 'store'])->middleware('throttle:contact');
Route::post('/devices', [DeviceController::class, 'store'])->middleware('throttle:devices');

// Code WhatsApp (connexion par code, ou vérification du numéro du compte), ouvert aux invités.
Route::prefix('phone')->group(function () {
    Route::get('/requirements', [PhoneVerificationController::class, 'requirements']);
    Route::post('/send-code', [PhoneVerificationController::class, 'sendCode'])->middleware('throttle:phone-send');
});

// Documents privés (pièces d'identité, preuves de paiement) : uniquement par lien signé
// de quelques minutes, généré par une route admin.
Route::get('/files/{file}', [PrivateFileController::class, 'show'])
    ->middleware('signed')
    ->where('file', '[A-Za-z0-9_-]+')
    ->name('private-file');

// Connexion, inscription, mot de passe oublié : fréquence limitée (anti force brute).
// Chaque usage a ses propres compteurs : un tiers qui insiste sur la connexion d'un compte ne
// bloque pas son « mot de passe oublié ». Les ÉCHECS de connexion sont en plus comptés par
// identifiant dans AuthController::login (remis à zéro après une connexion réussie).
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');
    Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:password-forgot');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:password-reset');
});

// Connexion par code WhatsApp (sans mot de passe) : le code est limité à 5 essais et à usage unique,
// la route à 10 essais par minute par IP. Le code se demande par POST /phone/send-code.
Route::post('/auth/phone/login', [AuthController::class, 'phoneLogin'])->middleware('throttle:phone-verify');

// Lien de confirmation de l'e-mail ajouté depuis le profil (signé, 60 min) : ouvert depuis la boîte
// mail, sans session. Répond par une petite page HTML. GET n'affiche qu'un bouton (les robots des
// messageries ouvrent les liens) ; le POST sur la même adresse signée confirme.
Route::middleware(['signed', 'throttle:email-confirm'])->group(function () {
    Route::get('/auth/email/confirm/{user}', [AuthController::class, 'showEmailConfirmation'])
        ->whereNumber('user')
        ->name('email.confirm');
    Route::post('/auth/email/confirm/{user}', [AuthController::class, 'confirmEmail'])
        ->whereNumber('user');
});

// ─── Connecté (session web ou jeton mobile) ──────────────────────────────────
Route::middleware(['auth:sanctum', 'not_blocked', 'console'])->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::patch('/me', [AuthController::class, 'updateMe']);
        Route::delete('/me', [AuthController::class, 'destroyMe']);
        Route::put('/password', [AuthController::class, 'updatePassword'])->middleware('throttle:auth');
        // Vérifier (ou changer) le numéro du compte avec le code reçu sur WhatsApp.
        Route::post('/me/phone', [AuthController::class, 'verifyPhone'])->middleware('throttle:phone-verify');
        Route::post('/logout', [AuthController::class, 'logout']);

        // Carnet d'adresses de livraison (10 au plus, une par défaut).
        Route::middleware('throttle:addresses')->group(function () {
            Route::post('/me/addresses', [AddressController::class, 'store']);
            Route::patch('/me/addresses/{id}', [AddressController::class, 'update'])->whereNumber('id');
            Route::delete('/me/addresses/{id}', [AddressController::class, 'destroy'])->whereNumber('id');
            Route::post('/me/addresses/{id}/default', [AddressController::class, 'makeDefault'])->whereNumber('id');
        });
    });

    Route::post('/uploads/images', [UploadController::class, 'image'])->middleware('throttle:uploads');

    // Passer commande : connexion obligatoire (le visiteur se connecte d'abord par code WhatsApp).
    Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:orders');
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{id}', [OrderController::class, 'show']);
    Route::post('/orders/{id}/payment/ngpay', [OnlinePaymentController::class, 'start'])->middleware('throttle:payments');
    Route::get('/orders/{id}/payment', [OnlinePaymentController::class, 'status'])->middleware('throttle:payments');

    Route::prefix('notifications')->group(function () {
        Route::get('/', [NotificationController::class, 'index']);
        Route::post('/read-all', [NotificationController::class, 'readAll']);
        Route::get('/preferences', [NotificationController::class, 'preferences']);
        Route::put('/preferences', [NotificationController::class, 'updatePreferences']);
        Route::patch('/{id}/read', [NotificationController::class, 'read'])->whereUuid('id');
        Route::delete('/{id}', [NotificationController::class, 'destroy'])->whereUuid('id');
    });

    // ─── Livreur ─────────────────────────────────────────────────────────────
    Route::middleware('role:livreur')->prefix('deliveries')->group(function () {
        Route::get('/', [DeliveryController::class, 'index']);
        Route::post('/{id}/confirm', [DeliveryController::class, 'confirm'])->middleware('throttle:deliveries');
    });

    // ─── Admin ───────────────────────────────────────────────────────────────
    // Seulement depuis la console (office.<domaine>) : voir EnsureConsoleSeparation.
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/products', [Admin\ProductController::class, 'index']);
        Route::post('/products', [Admin\ProductController::class, 'store']);
        Route::patch('/products/{product}', [Admin\ProductController::class, 'update']);
        Route::delete('/products/{product}', [Admin\ProductController::class, 'destroy']);

        Route::post('/categories', [Admin\CategoryController::class, 'store']);
        Route::patch('/categories/{category}', [Admin\CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [Admin\CategoryController::class, 'destroy']);

        Route::get('/ads', [Admin\AdController::class, 'index']);
        Route::post('/ads', [Admin\AdController::class, 'store']);
        Route::patch('/ads/{ad}', [Admin\AdController::class, 'update']);
        Route::delete('/ads/{ad}', [Admin\AdController::class, 'destroy']);

        Route::patch('/payment-methods/{paymentMethod}', [Admin\PaymentMethodController::class, 'update']);

        // Livraison : réglages, zones, quartiers, créneaux, jours fermés, planning.
        Route::prefix('delivery')->group(function () {
            Route::get('/', [Admin\DeliveryController::class, 'index']);
            Route::put('/settings', [Admin\DeliveryController::class, 'updateSettings']);
            Route::post('/zones', [Admin\DeliveryController::class, 'storeZone']);
            Route::patch('/zones/{zone}', [Admin\DeliveryController::class, 'updateZone']);
            Route::delete('/zones/{zone}', [Admin\DeliveryController::class, 'destroyZone']);
            Route::post('/districts', [Admin\DeliveryController::class, 'storeDistrict']);
            Route::post('/districts/assign', [Admin\DeliveryController::class, 'assignDistricts']);
            Route::patch('/districts/{district}', [Admin\DeliveryController::class, 'updateDistrict']);
            Route::delete('/districts/{district}', [Admin\DeliveryController::class, 'destroyDistrict']);
            Route::post('/slots', [Admin\DeliveryController::class, 'storeSlot']);
            Route::patch('/slots/{slot}', [Admin\DeliveryController::class, 'updateSlot']);
            Route::delete('/slots/{slot}', [Admin\DeliveryController::class, 'destroySlot']);
            Route::post('/closures', [Admin\DeliveryController::class, 'storeClosure']);
            Route::delete('/closures/{closure}', [Admin\DeliveryController::class, 'destroyClosure']);
            Route::get('/planning', [Admin\DeliveryController::class, 'planning']);
        });

        // Fournisseurs : prix d'achat, réglages des suggestions, achat de chaque commande.
        Route::get('/suppliers', [Admin\SupplierController::class, 'index']);
        Route::put('/suppliers/settings', [Admin\SupplierController::class, 'updateSettings']);
        Route::post('/suppliers', [Admin\SupplierController::class, 'store']);
        Route::patch('/suppliers/{supplier}', [Admin\SupplierController::class, 'update']);
        Route::delete('/suppliers/{supplier}', [Admin\SupplierController::class, 'destroy']);
        Route::get('/suppliers/{supplier}/products', [Admin\SupplierController::class, 'offers']);
        Route::put('/suppliers/{supplier}/products/{product}', [Admin\SupplierController::class, 'saveOffer']);
        Route::patch('/suppliers/{supplier}/products/{product}', [Admin\SupplierController::class, 'updateOffer']);
        Route::delete('/suppliers/{supplier}/products/{product}', [Admin\SupplierController::class, 'destroyOffer']);
        Route::get('/products/{product}/suppliers', [Admin\SupplierController::class, 'productOffers']);
        Route::get('/orders/{id}/sourcing', [Admin\SupplierController::class, 'sourcing']);
        Route::put('/orders/{id}/sourcing', [Admin\SupplierController::class, 'saveSourcing']);

        Route::get('/orders', [Admin\OrderController::class, 'index']);
        Route::get('/orders/{id}', [Admin\OrderController::class, 'show']);
        Route::patch('/orders/{id}', [Admin\OrderController::class, 'update']);
        Route::patch('/orders/{id}/status', [Admin\OrderController::class, 'updateStatus']);
        Route::delete('/orders/{id}', [Admin\OrderController::class, 'destroy']);

        Route::post('/orders/{id}/payment-proof', [Admin\PaymentProofController::class, 'store'])->middleware('throttle:uploads');
        Route::get('/orders/{id}/payment-proof', [Admin\PaymentProofController::class, 'show']);
        Route::delete('/orders/{id}/payment-proof', [Admin\PaymentProofController::class, 'destroy']);

        Route::get('/stats', Admin\StatsController::class);
        Route::get('/reports', Admin\ReportController::class);

        Route::get('/messages', [Admin\MessageController::class, 'index']);
        Route::patch('/messages/{message}', [Admin\MessageController::class, 'update']);
        Route::post('/messages/{message}/reply', [Admin\MessageController::class, 'reply'])->middleware('throttle:contact-reply');
        Route::delete('/messages/{message}', [Admin\MessageController::class, 'destroy']);

        Route::post('/couriers', [Admin\CourierController::class, 'store'])->middleware('throttle:uploads');
        Route::patch('/couriers/{user}', [Admin\CourierController::class, 'update'])->middleware('throttle:uploads');
        Route::get('/couriers/{user}/verification', [Admin\CourierController::class, 'verification']);

        Route::get('/users', [Admin\UserController::class, 'index']);
        Route::post('/users', [Admin\UserController::class, 'store']);
        Route::patch('/users/{user}', [Admin\UserController::class, 'update']);
        Route::delete('/users/{user}', [Admin\UserController::class, 'destroy']);
    });
});
