<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

/**
 * Référencement de la boutique (lumoo.ml).
 *
 * La boutique est une application React : sans JavaScript, chaque adresse renvoie la même page vide.
 * Google l'exécute (lentement), mais WhatsApp et Facebook non : l'aperçu d'un lien produit serait
 * celui de l'accueil. Caddy envoie donc ici /produit/… et /sitemap.xml (voir deploy/Caddyfile) :
 *  - page produit : la page de la boutique (index.html de la dernière mise en ligne) avec le titre,
 *    la description, l'image, les données structurées et un résumé lisible du produit. React prend
 *    ensuite la main et ouvre la fiche du produit ;
 *  - plan du site : l'accueil et tous les produits publiés.
 */
class SeoController extends Controller
{
    public function product(string $slug): Response|RedirectResponse
    {
        $id = preg_match('/(?:^|-)(\d+)$/', $slug, $m) ? (int) $m[1] : 0;
        $product = $id > 0 ? Product::query()->published()->with('category')->find($id) : null;

        if (! $product) {
            return $this->page([
                'title' => 'Produit introuvable – Lumoo',
                'robots' => 'noindex',
            ], 404);
        }

        // Une seule adresse par produit : un nom modifié ou mal tapé renvoie vers la bonne.
        if ($slug !== $product->slug()) {
            return redirect()->away($this->shop('/produit/'.$product->slug()), 301);
        }

        $url = $this->shop('/produit/'.$product->slug());
        $price = $product->effectivePrice();
        $priceText = number_format($price, 0, ',', ' ').' FCFA';
        $summary = Str::of(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>', '</li>'], ' ', (string) $product->description)))
            ->replaceMatches('/\s+/', ' ')->trim();
        $description = Str::limit(
            ($summary->isNotEmpty() ? $summary.' ' : '')."{$priceText}. Livré chez vous à Bamako par Lumoo.",
            158,
        );
        $title = "{$product->name} – {$priceText} | Lumoo Bamako";

        $data = [
            '@context' => 'https://schema.org',
            '@type' => 'Product',
            'name' => $product->name,
            'description' => $summary->isNotEmpty() ? (string) $summary : $product->name,
            'url' => $url,
            'offers' => [
                '@type' => 'Offer',
                'url' => $url,
                'price' => $price,
                'priceCurrency' => 'XOF',
                'availability' => $product->in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                'seller' => ['@id' => $this->shop('/#organisation')],
            ],
        ];
        if ($product->image_url) {
            $data['image'] = [$product->image_url];
        }
        if ($product->category) {
            $data['category'] = $product->category->name;
        }

        $e = fn (string $v) => e($v, false);
        $body = '<h1>'.$e($product->name).'</h1>'
            .'<p>'.$e($priceText).($product->unit ? ' / '.$e($product->unit) : '').'</p>'
            .($summary->isNotEmpty() ? '<p>'.$e((string) $summary).'</p>' : '')
            .'<p><a href="'.$e($this->shop('/')).'">Voir tous les produits Lumoo</a></p>';

        return $this->page([
            'title' => $title,
            'description' => $description,
            'url' => $url,
            'image' => $product->image_url,
            'type' => 'product',
            'jsonld' => $data,
            'body' => $body,
        ]);
    }

    public function sitemap(): Response
    {
        $urls = ['<url><loc>'.e($this->shop('/')).'</loc><changefreq>daily</changefreq><priority>1.0</priority></url>'];

        Product::query()->published()->select(['id', 'name', 'updated_at'])->orderBy('id')
            ->lazyById()
            ->each(function (Product $p) use (&$urls) {
                $urls[] = '<url><loc>'.e($this->shop('/produit/'.$p->slug())).'</loc>'
                    .($p->updated_at ? '<lastmod>'.$p->updated_at->toDateString().'</lastmod>' : '')
                    .'<changefreq>weekly</changefreq><priority>0.8</priority></url>';
            });

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n"
            .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n"
            .implode("\n", $urls)."\n</urlset>\n";

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    /** Adresse publique de la boutique (FRONTEND_URL), jamais celle de l'API. */
    private function shop(string $path): string
    {
        return rtrim((string) config('lumoo.frontend_url'), '/').$path;
    }

    /**
     * Page de la boutique avec les balises de référencement remplacées.
     *
     * @param  array{title: string, description?: string, url?: string, image?: ?string, type?: string, robots?: string, jsonld?: array, body?: string}  $meta
     */
    private function page(array $meta, int $status = 200): Response
    {
        $file = (string) config('lumoo.web_index');
        $html = is_readable($file) ? (string) file_get_contents($file) : '<!doctype html><html lang="fr"><head><title></title></head><body><div id="root"></div></body></html>';

        $e = fn (?string $v) => e((string) $v, false);
        $set = function (string $pattern, string $replacement) use (&$html) {
            $html = preg_replace($pattern, str_replace(['\\', '$'], ['\\\\', '\\$'], $replacement), $html, 1) ?? $html;
        };

        $set('#<title>.*?</title>#s', '<title>'.$e($meta['title']).'</title>');
        $set('#<meta property="og:title" content="[^"]*"\s*/?>#', '<meta property="og:title" content="'.$e($meta['title']).'" />');

        if (isset($meta['description'])) {
            $set('#<meta name="description" content="[^"]*"\s*/?>#', '<meta name="description" content="'.$e($meta['description']).'" />');
            $set('#<meta property="og:description" content="[^"]*"\s*/?>#', '<meta property="og:description" content="'.$e($meta['description']).'" />');
        }
        if (isset($meta['url'])) {
            $set('#<link rel="canonical" href="[^"]*"\s*/?>#', '<link rel="canonical" href="'.$e($meta['url']).'" />');
            $set('#<meta property="og:url" content="[^"]*"\s*/?>#', '<meta property="og:url" content="'.$e($meta['url']).'" />');
        } else {
            // Page sans adresse propre (introuvable) : pas d'adresse canonique trompeuse.
            $set('#\s*<link rel="canonical" href="[^"]*"\s*/?>#', '');
        }
        if (! empty($meta['image'])) {
            $set('#<meta property="og:image" content="[^"]*"\s*/?>#', '<meta property="og:image" content="'.$e($meta['image']).'" />');
            // Dimensions et texte alternatif de l'image de l'accueil : faux pour la photo du produit.
            $html = preg_replace('#\s*<meta property="og:image:(?:width|height|alt)" content="[^"]*"\s*/?>#', '', $html) ?? $html;
        }
        if (isset($meta['type'])) {
            $set('#<meta property="og:type" content="[^"]*"\s*/?>#', '<meta property="og:type" content="'.$e($meta['type']).'" />');
        }
        if (isset($meta['robots'])) {
            $set('#<meta name="robots" content="[^"]*"\s*/?>#', '<meta name="robots" content="'.$e($meta['robots']).'" />');
        }
        if (isset($meta['jsonld'])) {
            $json = json_encode($meta['jsonld'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
            $set('#</head>#', '<script type="application/ld+json">'.$json.'</script></head>');
        }
        if (isset($meta['body'])) {
            $set('#<noscript>.*?</noscript>#s', '<noscript>'.$meta['body'].'</noscript>');
        }

        return response($html, $status, [
            'Content-Type' => 'text/html; charset=utf-8',
            // Court : un prix ou une photo changés dans la console se voient vite.
            'Cache-Control' => 'public, max-age=300',
        ]);
    }
}
