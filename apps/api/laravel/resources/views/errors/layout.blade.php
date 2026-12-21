{{--
    Pages d'erreur de l'API vues dans un navigateur (api.<domaine>/une-adresse-inconnue, panne, maintenance).
    Les applications reçoivent toujours du JSON : ces pages ne servent qu'aux personnes.
    Aucune ressource externe ni JavaScript : elles doivent s'afficher même quand tout le reste est en panne.
--}}
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>@yield('title') — Lumoo</title>
    <style>
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
               font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f0fdf4; color: #111827; }
        main { max-width: 30rem; margin: 1.5rem; padding: 2.5rem 2rem; background: #fff; border-radius: 1.5rem;
               box-shadow: 0 10px 30px rgba(22, 163, 74, .15); text-align: center; }
        .brand { font-weight: 900; font-size: 1.5rem; color: #15803d; margin: 0; }
        .code { font-weight: 900; font-size: 5rem; line-height: 1; color: #dcfce7; margin: 1rem 0 0; letter-spacing: -.04em; }
        h1 { font-size: 1.375rem; font-weight: 800; margin: .5rem 0 .75rem; }
        p { font-size: 1rem; line-height: 1.6; margin: 0; color: #374151; }
        .actions { display: flex; flex-direction: column; gap: .75rem; margin-top: 1.75rem; }
        /* Vert foncé #15803d : contraste 5,0:1 avec le blanc. */
        a.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: .75rem 1.5rem;
                border-radius: 9999px; font-weight: 800; text-decoration: none; transition: transform .15s ease, opacity .15s ease; }
        a.primary { background: #15803d; color: #fff; box-shadow: 0 8px 20px rgba(21, 128, 61, .3); }
        /* Vert WhatsApp réservé à la commande ; texte foncé pour le contraste. */
        a.whatsapp { background: #25D366; color: #102a18; }
        a.btn:hover { opacity: .92; }
        a.btn:active { transform: scale(.97); }
        a.btn:focus-visible { outline: 3px solid #111827; outline-offset: 3px; }
        @media (prefers-reduced-motion: reduce) { a.btn { transition: none; } }
    </style>
</head>
<body>
<main>
    <p class="brand">Lumoo</p>
    <p class="code" aria-hidden="true">@yield('code')</p>
    <h1>@yield('heading')</h1>
    <p>@yield('message')</p>
    <div class="actions">
        <a class="btn primary" href="{{ rtrim((string) config('lumoo.frontend_url'), '/') }}/">Aller à la boutique</a>
        <a class="btn whatsapp" href="https://wa.me/22384007200" rel="noopener">Commander sur WhatsApp</a>
    </div>
</main>
</body>
</html>
