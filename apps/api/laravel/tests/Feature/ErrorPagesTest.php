<?php

namespace Tests\Feature;

use Tests\TestCase;

/** Pages d'erreur aux couleurs de Lumoo pour les personnes ; JSON pour les applications. */
class ErrorPagesTest extends TestCase
{
    public function test_une_adresse_inconnue_ouverte_dans_un_navigateur_montre_la_page_404_lumoo(): void
    {
        $this->get('/une-page-qui-n-existe-pas', ['Accept' => 'text/html'])
            ->assertNotFound()
            ->assertSee('Oups, cette page n’existe pas', false)
            ->assertSee('Aller à la boutique')
            ->assertSee('noindex', false);
    }

    public function test_les_applications_recoivent_toujours_du_json(): void
    {
        $this->getJson('/api/v1/route-inconnue')
            ->assertNotFound()
            ->assertHeader('Content-Type', 'application/json')
            ->assertExactJson(['message' => 'Élément introuvable.']);
    }
}
