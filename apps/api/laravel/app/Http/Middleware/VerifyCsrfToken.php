<?php

namespace App\Http\Middleware;

use App\Support\AdminConsole;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Protection CSRF de Laravel, avec un cookie à part pour la console : la boutique et la console
 * ouvertes dans le même navigateur n'écrasent pas le jeton l'une de l'autre.
 */
class VerifyCsrfToken extends PreventRequestForgery
{
    protected function newCookie($request, $config)
    {
        $cookie = parent::newCookie($request, $config);

        return AdminConsole::isRequest($request)
            ? new Cookie(
                AdminConsole::CSRF_COOKIE,
                $cookie->getValue(),
                $cookie->getExpiresTime(),
                $cookie->getPath(),
                $cookie->getDomain(),
                $cookie->isSecure(),
                false,
                false,
                $cookie->getSameSite(),
                $cookie->isPartitioned(),
            )
            : $cookie;
    }
}
