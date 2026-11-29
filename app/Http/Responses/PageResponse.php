<?php

declare(strict_types=1);

namespace App\Http\Responses;

use App\Support\Frontend;
use Illuminate\Contracts\Support\Responsable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\AlwaysProp;
use Inertia\DeferProp;
use Inertia\Inertia;
use Inertia\LiveProp;
use Inertia\MergeProp;
use Inertia\OnceProp;
use Inertia\OptionalProp;
use Inertia\ProvidesInertiaProperties;
use Inertia\ProvidesInertiaProperty;
use Inertia\ScrollProp;
use LogicException;
use Symfony\Component\HttpFoundation\Response;

/**
 * One of the app's pages. An Inertia visit, or a browser loading the page,
 * gets the Inertia page as it always has. A JSON request that isn't an
 * Inertia visit gets the page's name and props, the shape Keyring answers
 * its own pages with, for a headless frontend to render its own page from:
 *
 *     {"page": "settings/profile", "props": {...}}
 *
 * The JSON is sent with Cache-Control: no-store, private, as Keyring sends
 * its own pages, since the props are the signed-in user's. A prop that's a
 * closure is called, as Inertia calls it, and Inertia::always() unwrapped.
 * Inertia's other prop wrappers (defer, optional, merge, once...) only mean
 * something to an Inertia visit, so they're refused rather than sent as they
 * are.
 *
 * In headless mode Laravel renders no pages, so anything but JSON is a 404.
 */
final readonly class PageResponse implements Responsable
{
    /**
     * @param  array<string, mixed>  $props
     */
    public function __construct(
        public string $page,
        public array $props = [],
    ) {}

    /**
     * The same page, with one more prop.
     */
    public function with(string $key, mixed $value): self
    {
        return new self($this->page, [...$this->props, $key => $value]);
    }

    /**
     * @param  Request  $request
     */
    public function toResponse($request): Response
    {
        if (Frontend::wantsJson($request)) {
            return new JsonResponse(['page' => $this->page, 'props' => (object) $this->resolvedProps()], headers: [
                'Cache-Control' => 'no-store, private',
            ]);
        }

        abort_if(Frontend::headless(), 404);

        return Inertia::render($this->page, $this->props)->toResponse($request);
    }

    /**
     * The props for the JSON answer, closures called.
     *
     * @return array<string, mixed>
     */
    private function resolvedProps(): array
    {
        $props = [];

        foreach ($this->props as $key => $prop) {
            // Inertia::always() only says to send it every time, which a
            // JSON answer does anyway.
            $prop = $prop instanceof AlwaysProp ? $prop() : value($prop);

            foreach ([DeferProp::class, LiveProp::class, MergeProp::class, OnceProp::class, OptionalProp::class, ScrollProp::class, ProvidesInertiaProperty::class, ProvidesInertiaProperties::class] as $wrapper) {
                if ($prop instanceof $wrapper) {
                    throw new LogicException("The [{$key}] prop of the [{$this->page}] page is ".class_basename($prop).', which only an Inertia visit can honour, so it can\'t be sent as JSON: pass the value, or a closure that returns it.');
                }
            }

            $props[$key] = $prop;
        }

        return $props;
    }
}
