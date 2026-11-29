<?php

namespace Tests\Feature\Headless;

use App\Http\Responses\PageResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * A page's JSON answer has the props the Inertia page gets: closures are
 * called, and Inertia's wrappers that only an Inertia visit can honour are
 * refused rather than sent as they are.
 */
class PageResponseTest extends TestCase
{
    public function test_closures_are_called_and_always_props_unwrapped()
    {
        $response = (new PageResponse('dashboard', [
            'plain' => 'value',
            'lazy' => fn () => ['count' => 2],
            'always' => Inertia::always(fn () => 'kept'),
        ]))->toResponse($this->jsonRequest());

        $this->assertSame(
            '{"page":"dashboard","props":{"plain":"value","lazy":{"count":2},"always":"kept"}}',
            $response->getContent(),
        );
    }

    /**
     * @return array<string, array{\Closure(): mixed}>
     */
    public static function wrappers(): array
    {
        return [
            'defer' => [fn () => Inertia::defer(fn () => 1)],
            'optional' => [fn () => Inertia::optional(fn () => 1)],
            'merge' => [fn () => Inertia::merge([1])],
            'deep merge' => [fn () => Inertia::deepMerge([1])],
            'once' => [fn () => Inertia::once(fn () => 1)],
            'scroll' => [fn () => Inertia::scroll([1])],
            'a closure returning one' => [fn () => fn () => Inertia::defer(fn () => 1)],
        ];
    }

    #[DataProvider('wrappers')]
    public function test_inertia_only_props_are_refused(\Closure $wrapper)
    {
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('The [items] prop of the [dashboard] page is');

        (new PageResponse('dashboard', ['items' => $wrapper()]))->toResponse($this->jsonRequest());
    }

    private function jsonRequest(): Request
    {
        return Request::create('/dashboard', server: ['HTTP_ACCEPT' => 'application/json']);
    }
}
