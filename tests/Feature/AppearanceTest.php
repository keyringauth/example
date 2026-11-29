<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * The appearance cookie isn't encrypted, so anyone can set it to anything.
 * Only light, dark and system ever reach the page's inline script.
 */
class AppearanceTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, array{string, string}>
     */
    public static function cookies(): array
    {
        return [
            'light' => ['light', 'light'],
            'dark' => ['dark', 'dark'],
            'system' => ['system', 'system'],
            'a quote' => ["';alert(1);//", 'system'],
            'a backslash' => ['\\', 'system'],
            'markup' => ['</script><script>alert(1)</script>', 'system'],
            'another case' => ['DARK', 'system'],
        ];
    }

    #[DataProvider('cookies')]
    public function test_the_page_only_ever_gets_light_dark_or_system(string $cookie, string $appearance)
    {
        $html = $this->withUnencryptedCookie('appearance', $cookie)->get(route('home'))->assertOk()->getContent();

        $this->assertStringContainsString("const appearance = '{$appearance}';", $html);
        $this->assertStringNotContainsString('alert(1)', $html);
    }

    public function test_dark_marks_the_page_dark_before_it_paints()
    {
        $this->withUnencryptedCookie('appearance', 'dark')->get(route('home'))->assertSee('<html lang="en" class="dark">', false);
        $this->withUnencryptedCookie('appearance', 'nonsense')->get(route('home'))->assertDontSee('class="dark"', false);
    }
}
