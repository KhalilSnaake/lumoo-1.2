<?php

namespace App\Console\Commands;

use App\Models\Ad;
use App\Models\Product;
use App\Support\PublicImage;
use Illuminate\Console\Command;

/**
 * Crée les miniatures (400 px produits, 800 px publicités) des images enregistrées avant leur apparition.
 * Les nouvelles photos en ont une dès l'envoi. Relançable : ne refait jamais une miniature existante.
 */
class GenerateImageThumbnails extends Command
{
    protected $signature = 'images:thumbnails';

    protected $description = 'Crée les miniatures manquantes des photos produits (400 px) et des publicités (800 px)';

    public function handle(): int
    {
        $created = 0;
        Product::query()->whereNotNull('image_url')->where('image_url', '!=', '')->select(['id', 'image_url'])
            ->lazyById()
            ->each(function (Product $product) use (&$created) {
                if (PublicImage::ensureThumbnail($product->image_url)) {
                    $created++;
                }
            });
        Ad::query()->whereNotNull('image_url')->where('image_url', '!=', '')->select(['id', 'image_url'])
            ->lazyById()
            ->each(function (Ad $ad) use (&$created) {
                if (PublicImage::ensureThumbnail($ad->image_url)) {
                    $created++;
                }
            });

        $this->info("{$created} miniature(s) créée(s).");

        return self::SUCCESS;
    }
}
