<?php

namespace App\Support;

final class WaitDelay
{
    /** Délai lisible pour un message de limite : « dans 1 min », « dans 3 min », « dans 2 h ». */
    public static function human(int $seconds): string
    {
        if ($seconds <= 60) {
            return 'dans 1 min';
        }
        if ($seconds < 3600) {
            return 'dans '.(int) ceil($seconds / 60).' min';
        }

        return 'dans '.(int) ceil($seconds / 3600).' h';
    }
}
