<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>{{ $title }} — Lumoo</title>
    <style>
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
               font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f0fdf4; color: #111827; }
        main { max-width: 28rem; margin: 1.5rem; padding: 2rem; background: #fff; border-radius: 1.5rem;
               box-shadow: 0 10px 30px rgba(22, 163, 74, .15); text-align: center; }
        .brand { font-weight: 900; font-size: 1.5rem; color: #15803d; margin: 0 0 1rem; }
        h1 { font-size: 1.25rem; font-weight: 800; margin: 0 0 .75rem; }
        p { font-size: 1rem; line-height: 1.5; margin: 0; color: #374151; }
    </style>
</head>
<body>
    <main>
        <p class="brand">Lumoo</p>
        <h1>{{ $title }}</h1>
        <p>{{ $text }}</p>
    </main>
</body>
</html>
