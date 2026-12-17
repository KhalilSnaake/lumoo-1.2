<?php

use App\Http\Controllers\SeoController;
use Illuminate\Support\Facades\Route;

// Appelées par Caddy pour la boutique : lumoo.ml/produit/… et lumoo.ml/sitemap.xml (deploy/Caddyfile).
Route::get('/produit/{slug}', [SeoController::class, 'product'])->where('slug', '[A-Za-z0-9-]+');
Route::get('/sitemap.xml', [SeoController::class, 'sitemap']);
