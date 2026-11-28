<?php

namespace Tests\Feature\Headless;

use App\Http\Middleware\IgnoreInvalidForwardedPrefix;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Headless, Laravel believes the frontend's server about the prefix it's
 * under (X-Forwarded-Prefix: /backend), but only when it's a plain path:
 * anything else is ignored, so no URL Laravel builds can be moved onto
 * another host by it.
 *
 * Each test makes one forwarded request: the URL generator keeps the root
 * of the first request it saw for the next ones in the same test.
 */
class ForwardedPrefixTest extends TestCase
{
    use RefreshDatabase, RunsHeadless;

    /**
     * @return array<string, array{string, string}>
     */
    public static function validPrefixes(): array
    {
        return [
            'the kits\' prefix' => ['/backend', 'https://app.example.test/backend'],
            'a frontend under a path' => ['/app/backend', 'https://app.example.test/app/backend'],
            'with a trailing slash' => ['/backend/', 'https://app.example.test/backend'],
            'dots that are not a segment' => ['/v1..2/back.end', 'https://app.example.test/v1..2/back.end'],
        ];
    }

    #[DataProvider('validPrefixes')]
    public function test_a_plain_path_prefix_is_believed(string $prefix, string $root)
    {
        $this->throughTheFrontend($prefix)->assertOk();

        $this->assertSame($root, request()->root());
        $this->assertSame($root.'/confirm', url('/confirm'));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function invalidPrefixes(): array
    {
        return [
            'another host after the forwarded one' => ['.evil.example'],
            'no leading slash' => ['backend'],
            'a protocol-relative host' => ['//evil.example'],
            'a double slash further in' => ['/backend//evil.example'],
            'a backslash' => ['/\\evil.example'],
            'userinfo' => ['/@evil.example'],
            'a control character' => ["/back\tend"],
            'a null byte' => ["/back\0end"],
            'a delete character' => ["/back\x7Fend"],
            'a parent segment' => ['/backend/../admin'],
            'only a parent segment' => ['/..'],
            'a trailing parent segment' => ['/backend/..'],
            'an empty prefix' => [''],
            'only a slash' => ['/'],
            'a bad first value in a list' => ['/a/..,x'],
            'a list of good values' => ['/backend,/backend'],
            'a current segment' => ['/./backend'],
            'a trailing current segment' => ['/backend/.'],
            'a query' => ['/backend?x=1'],
            'a fragment' => ['/backend#x'],
            'an escape' => ['/back%2Fend'],
            'an escaped parent segment' => ['/backend/%2e%2e'],
            'a space' => ['/back end'],
            'a colon' => ['/backend:8000'],
            'a letter outside ascii' => ['/bäckend'],
            'a trailing newline' => ["/backend\n"],
        ];
    }

    #[DataProvider('invalidPrefixes')]
    public function test_any_other_prefix_is_ignored(string $prefix)
    {
        $this->throughTheFrontend($prefix)->assertOk();

        $this->assertSame('https://app.example.test', request()->root());
        $this->assertSame('https://app.example.test/confirm', url('/confirm'));
    }

    public function test_two_good_prefixes_in_separate_headers_are_dropped()
    {
        $request = Request::create('/api/me');
        $request->headers->set('X-Forwarded-Prefix', ['/backend', '/backend']);

        (new IgnoreInvalidForwardedPrefix)->handle($request, fn () => response('ok'));

        $this->assertFalse($request->headers->has('X-Forwarded-Prefix'));
    }

    public function test_one_bad_prefix_among_several_headers_drops_them_all()
    {
        $request = Request::create('/api/me');
        $request->headers->set('X-Forwarded-Prefix', ['/backend', '.evil.example']);

        (new IgnoreInvalidForwardedPrefix)->handle($request, fn () => response('ok'));

        $this->assertFalse($request->headers->has('X-Forwarded-Prefix'));
    }

    private function throughTheFrontend(string $prefix): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => 'app.example.test',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Prefix' => $prefix,
            ])
            ->getJson('/api/me');
    }
}
