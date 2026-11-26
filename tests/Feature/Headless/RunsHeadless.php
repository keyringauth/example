<?php

namespace Tests\Feature\Headless;

/**
 * Runs the app as a headless kit's .env would: APP_FRONTEND=headless, with
 * the frontend on https://app.example.test. Set before the app boots, so
 * the config files and service providers read them.
 */
trait RunsHeadless
{
    /**
     * @var array<string, string>
     */
    private array $headlessEnv = [
        'APP_FRONTEND' => 'headless',
        'FRONTEND_URL' => 'https://app.example.test',
    ];

    protected function setUp(): void
    {
        foreach ($this->headlessEnv as $key => $value) {
            $_ENV[$key] = $_SERVER[$key] = $value;
        }

        parent::setUp();
    }

    protected function tearDown(): void
    {
        parent::tearDown();

        foreach (array_keys($this->headlessEnv) as $key) {
            unset($_ENV[$key], $_SERVER[$key]);
        }
    }
}
