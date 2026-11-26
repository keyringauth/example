<?php

namespace Tests\Feature\Headless;

/**
 * Runs the app as a headless kit's .env would: APP_FRONTEND=headless, with
 * the frontend on https://app.example.test. Set before the app boots, so
 * the config files and service providers read them, and put back as they
 * were afterwards (phpunit.xml pins the Inertia defaults).
 */
trait RunsHeadless
{
    /**
     * @var array<string, string>
     */
    protected array $headlessEnv = [
        'APP_FRONTEND' => 'headless',
        'FRONTEND_URL' => 'https://app.example.test',
        'TRUSTED_PROXIES' => '',
    ];

    /**
     * What each variable was before, null when it wasn't set.
     *
     * @var array<string, array{env: mixed, server: mixed, getenv: string|false}>
     */
    private array $envBeforeHeadless = [];

    protected function setUp(): void
    {
        foreach ($this->headlessEnv as $key => $value) {
            $this->envBeforeHeadless[$key] = [
                'env' => $_ENV[$key] ?? null,
                'server' => $_SERVER[$key] ?? null,
                'getenv' => getenv($key),
            ];

            $_ENV[$key] = $_SERVER[$key] = $value;
            putenv("{$key}={$value}");
        }

        parent::setUp();
    }

    protected function tearDown(): void
    {
        parent::tearDown();

        foreach ($this->envBeforeHeadless as $key => $before) {
            if ($before['env'] === null) {
                unset($_ENV[$key]);
            } else {
                $_ENV[$key] = $before['env'];
            }

            if ($before['server'] === null) {
                unset($_SERVER[$key]);
            } else {
                $_SERVER[$key] = $before['server'];
            }

            putenv($before['getenv'] === false ? $key : "{$key}={$before['getenv']}");
        }

        $this->envBeforeHeadless = [];
    }
}
