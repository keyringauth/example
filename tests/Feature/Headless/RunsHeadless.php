<?php

namespace Tests\Feature\Headless;

use Throwable;

/**
 * Runs the app as a headless kit's .env would: APP_FRONTEND=headless, with
 * the frontend on https://app.example.test. Set before the app boots, so
 * the config files and service providers read them, and put back as they
 * were afterwards, even when the app fails to boot (phpunit.xml pins the
 * Inertia defaults).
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

        // The app has to boot with them, so they're set first. If booting
        // fails, PHPUnit skips tearDown(), so they're put back here, or
        // they'd leak into the next tests in this process.
        try {
            parent::setUp();
        } catch (Throwable $e) {
            $this->restoreEnvBeforeHeadless();

            throw $e;
        }
    }

    protected function tearDown(): void
    {
        try {
            parent::tearDown();
        } finally {
            $this->restoreEnvBeforeHeadless();
        }
    }

    private function restoreEnvBeforeHeadless(): void
    {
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
