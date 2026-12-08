<?php

namespace Tests\Feature;

use App\Support\PhoneCode\CodeSender;
use App\Support\PhoneCode\GreenApiCodeSender;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class GreenApiCodeSenderTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        config([
            'lumoo.phone.driver' => 'greenapi',
            'services.greenapi' => ['url' => 'https://7107.api.greenapi.com/', 'id_instance' => '1234567890', 'token' => 'jeton-test'],
        ]);
    }

    public function test_le_mode_greenapi_utilise_green_api(): void
    {
        $this->assertInstanceOf(GreenApiCodeSender::class, app(CodeSender::class));
    }

    public function test_envoie_le_code_au_numero_whatsapp(): void
    {
        Http::fake(['7107.api.greenapi.com/*' => Http::response(['idMessage' => 'ABC123'])]);

        app(CodeSender::class)->send('+22370000001', '482913');

        Http::assertSent(function (Request $request) {
            return $request->url() === 'https://7107.api.greenapi.com/waInstance1234567890/sendMessage/jeton-test'
                && $request['chatId'] === '22370000001@c.us'
                && str_contains($request['message'], '482913')
                && str_contains($request['message'], '10 minutes');
        });
    }

    public function test_un_refus_de_green_api_leve_une_erreur(): void
    {
        // 466 : limite du forfait atteinte (forfait gratuit : 3 numéros).
        Http::fake(['*' => Http::response(['message' => 'quota exceeded'], 466)]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('HTTP 466');
        app(CodeSender::class)->send('+22370000001', '482913');
    }

    public function test_sans_identifiants_rien_ne_part(): void
    {
        config(['services.greenapi.token' => null]);

        $this->expectException(RuntimeException::class);
        app(CodeSender::class)->send('+22370000001', '482913');
        Http::assertNothingSent();
    }
}
