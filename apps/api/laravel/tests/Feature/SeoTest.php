<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Pages produits et plan du site servis à Google et WhatsApp (lumoo.ml/produit/…, /sitemap.xml). */
class SeoTest extends TestCase
{
    use RefreshDatabase;

    private string $index;

    protected function setUp(): void
    {
        parent::setUp();
        // Page de la boutique telle que construite par Vite (balises reprises de apps/web/index.html).
        $this->index = tempnam(sys_get_temp_dir(), 'index');
        file_put_contents($this->index, <<<'HTML'
            <!doctype html><html lang="fr"><head>
            <title>Lumoo – Vos courses à Bamako, livrées chez vous</title>
            <meta name="description" content="Accueil" />
            <link rel="canonical" href="https://lumoo.ml/" />
            <meta name="robots" content="index, follow, max-image-preview:large" />
            <meta property="og:type" content="website" />
            <meta property="og:url" content="https://lumoo.ml/" />
            <meta property="og:title" content="Accueil" />
            <meta property="og:description" content="Accueil" />
            <meta property="og:image" content="https://lumoo.ml/og-lumoo.jpg" />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:alt" content="Lumoo" />
            </head><body><div id="root"></div><noscript><h1>Accueil</h1></noscript>
            <script type="module" src="/assets/index-abc.js"></script></body></html>
            HTML);
        config(['lumoo.web_index' => $this->index, 'lumoo.frontend_url' => 'https://lumoo.ml']);
    }

    protected function tearDown(): void
    {
        @unlink($this->index);
        parent::tearDown();
    }

    private function product(array $attrs = []): Product
    {
        return Product::create($attrs + [
            'name' => 'Riz parfumé 25 kg', 'price' => 20000, 'promo_price' => 18500, 'unit' => 'sac',
            'description' => '<p>Riz <b>long grain</b> de qualité.</p>',
            'image_url' => 'https://api.lumoo.ml/storage/images/product/0b1c2d3e-aaaa-bbbb-cccc-123456789abc.webp',
            'category_id' => Category::firstOrCreate(['name' => 'Alimentaire'])->id,
            'published' => true, 'in_stock' => true,
        ]);
    }

    public function test_la_page_produit_porte_titre_aperçu_et_donnees_structurees(): void
    {
        $p = $this->product();
        $this->assertSame("riz-parfume-25-kg-{$p->id}", $p->slug());

        $html = $this->get("/seo/produit/riz-parfume-25-kg-{$p->id}")->assertOk()
            ->assertHeader('Content-Type', 'text/html; charset=utf-8')->getContent();

        $this->assertStringContainsString('<title>Riz parfumé 25 kg – 18 500 FCFA | Lumoo Bamako</title>', $html);
        $this->assertStringContainsString('<meta name="description" content="Riz long grain de qualité. 18 500 FCFA. Livré chez vous à Bamako par Lumoo." />', $html);
        $this->assertStringContainsString("<link rel=\"canonical\" href=\"https://lumoo.ml/produit/riz-parfume-25-kg-{$p->id}\" />", $html);
        $this->assertStringContainsString('<meta property="og:image" content="https://api.lumoo.ml/storage/images/product/0b1c2d3e-aaaa-bbbb-cccc-123456789abc.webp" />', $html);
        $this->assertStringContainsString('<meta property="og:type" content="product" />', $html);
        $this->assertStringNotContainsString('og:image:width', $html);
        $this->assertStringContainsString('<noscript><h1>Riz parfumé 25 kg</h1><p>18 500 FCFA / sac</p>', $html);
        // L'application React se charge toujours.
        $this->assertStringContainsString('/assets/index-abc.js', $html);

        preg_match('#<script type="application/ld\+json">(.*?)</script>#', $html, $m);
        $data = json_decode($m[1], true);
        $this->assertSame('Product', $data['@type']);
        $this->assertSame(18500, $data['offers']['price']);
        $this->assertSame('XOF', $data['offers']['priceCurrency']);
        $this->assertSame('https://schema.org/InStock', $data['offers']['availability']);
        $this->assertSame('Alimentaire', $data['category']);
    }

    public function test_un_nom_d_adresse_different_redirige_vers_la_bonne_adresse(): void
    {
        $p = $this->product();

        $this->get("/seo/produit/ancien-nom-{$p->id}")
            ->assertStatus(301)->assertRedirect("https://lumoo.ml/produit/riz-parfume-25-kg-{$p->id}");
    }

    public function test_produit_absent_ou_non_publie_renvoie_404_non_indexee(): void
    {
        $hidden = $this->product(['published' => false]);

        foreach (["/seo/produit/riz-parfume-25-kg-{$hidden->id}", '/seo/produit/inconnu-99999', '/seo/produit/sans-numero'] as $url) {
            $html = $this->get($url)->assertNotFound()->getContent();
            $this->assertStringContainsString('<meta name="robots" content="noindex" />', $html);
            $this->assertStringNotContainsString('rel="canonical"', $html);
        }
    }

    public function test_les_textes_du_produit_sont_echappes(): void
    {
        $p = $this->product(['name' => 'Huile "spéciale" <script>alert(1)</script>', 'description' => '$1 \\0 ok']);

        $html = $this->get('/seo/produit/'.$p->slug())->assertOk()->getContent();

        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
        $this->assertStringContainsString('$1 \\0 ok', $html);
    }

    public function test_le_plan_du_site_liste_l_accueil_et_les_produits_publies(): void
    {
        $p = $this->product();
        $hidden = $this->product(['name' => 'Caché', 'published' => false]);

        $xml = $this->get('/seo/sitemap.xml')->assertOk()
            ->assertHeader('Content-Type', 'application/xml; charset=utf-8')->getContent();

        $this->assertStringContainsString('<loc>https://lumoo.ml/</loc>', $xml);
        $this->assertStringContainsString("<loc>https://lumoo.ml/produit/riz-parfume-25-kg-{$p->id}</loc>", $xml);
        $this->assertStringNotContainsString("-{$hidden->id}</loc>", $xml);
        $this->assertNotFalse(simplexml_load_string($xml));
    }

    public function test_le_catalogue_renvoie_l_adresse_du_produit(): void
    {
        $p = $this->product();

        $this->getJson('/api/v1/products')->assertOk()->assertJsonPath('data.0.slug', "riz-parfume-25-kg-{$p->id}");
    }

    public function test_aucune_session_n_est_ouverte(): void
    {
        $p = $this->product();

        $this->get('/seo/produit/'.$p->slug())->assertOk()->assertCookieMissing(config('session.cookie'));
    }
}
