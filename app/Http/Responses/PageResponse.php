<?php

declare(strict_types=1);

namespace App\Http\Responses;

use App\Support\Frontend;
use Illuminate\Contracts\Support\Responsable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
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
 * its own pages, since the props are the signed-in user's.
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
            return new JsonResponse(['page' => $this->page, 'props' => (object) $this->props], headers: [
                'Cache-Control' => 'no-store, private',
            ]);
        }

        abort_if(Frontend::headless(), 404);

        return Inertia::render($this->page, $this->props)->toResponse($request);
    }
}
