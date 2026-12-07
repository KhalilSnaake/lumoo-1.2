<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    {{-- L'adresse de la page est signée : elle ne part pas dans l'en-tête Referer. --}}
    <meta name="referrer" content="no-referrer">
    <title>{{ $title }} — Lumoo</title>
    <style>
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
               font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f0fdf4; color: #111827; }
        main { max-width: 28rem; margin: 1.5rem; padding: 2rem; background: #fff; border-radius: 1.5rem;
               box-shadow: 0 10px 30px rgba(22, 163, 74, .15); text-align: center; }
        .brand { font-weight: 900; font-size: 1.5rem; color: #15803d; margin: 0 0 1rem; }
        h1 { font-size: 1.25rem; font-weight: 800; margin: 0 0 .75rem; }
        p { font-size: 1rem; line-height: 1.5; margin: 0; color: #374151; }
        form { margin: 1.5rem 0 0; }
        .hint { margin: 1.25rem 0 0; padding: .75rem 1rem; border-radius: 1rem; background: #f9fafb; border: 1px solid #e5e7eb; color: #374151; font-size: 1rem; }
        .hint strong { color: #111827; }
        .not-you { margin: .75rem 0 0; font-size: 1rem; color: #374151; }
        /* Vert foncé #15803d : contraste 5,0:1 avec le blanc (le vert #16a34a n'atteint pas 4,5:1). */
        button { display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
                 min-height: 48px; width: 100%; padding: .75rem 1.5rem; border: 0; border-radius: 9999px;
                 background: #15803d; color: #fff; font: inherit; font-size: 1rem; font-weight: 800; cursor: pointer;
                 box-shadow: 0 8px 20px rgba(21, 128, 61, .3); transition: transform .15s ease, opacity .15s ease; }
        button:hover { opacity: .92; }
        button:active { transform: scale(.97); }
        button:focus-visible { outline: 3px solid #111827; outline-offset: 3px; }
        button svg { width: 24px; height: 24px; flex: none; }
        @media (prefers-reduced-motion: reduce) { button { transition: none; } button:active { transform: none; } }
    </style>
</head>
<body>
    <main>
        <p class="brand">Lumoo</p>
        <h1>{{ $title }}</h1>
        <p>{{ $text }}</p>
        @if (! empty($action))
            @if (! empty($hint))
                {{-- Indice du compte demandeur : la personne qui reçoit le lien d'un inconnu le reconnaît. --}}
                <p class="hint">Demande faite depuis <strong>{{ $hint }}</strong>.</p>
            @endif
            <p class="not-you">Ce n'est pas vous ? Fermez cette page : l'adresse ne sera pas ajoutée.</p>
            {{-- Même adresse signée, en POST : seul ce clic confirme (les robots des messageries ne font que des GET). --}}
            <form method="post" action="{{ $action }}">
                <button type="submit">
                    {{-- Icône Lucide « mail-check » --}}
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/><path d="m16 19 2 2 4-4"/></svg>
                    Confirmer mon adresse
                </button>
            </form>
        @endif
    </main>
</body>
</html>
