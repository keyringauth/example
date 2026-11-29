<?php

namespace Tests\Feature\Demo;

use App\Demo\EmailGallery;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;
use Keyring\KeyringManager;
use Tests\TestCase;

class EmailGalleryTest extends TestCase
{
    public function test_every_email_is_in_the_gallery_once_in_its_group()
    {
        $groups = (new EmailGallery)->groups()->map(fn ($emails) => $emails->pluck('type')->all());

        $this->assertSame(EmailGallery::GROUPS, $groups->keys()->all());
        $this->assertEqualsCanonicalizing([...KeyringManager::NOTIFICATIONS, 'verify_email', 'reset_password'], $groups->flatten()->all());

        $this->assertContains('second_factor_failed', $groups['Security alerts']);
        $this->assertContains('new_device', $groups['Security alerts']);
        $this->assertContains('password_changed', $groups['Confirmations']);
        $this->assertContains('verification_code', $groups['Emails a flow needs']);
        $this->assertSame(['verify_email', 'reset_password'], $groups["Laravel's emails"]);
    }

    public function test_the_plain_text_part_is_the_emails_own()
    {
        $text = (new EmailGallery)->text('new_device');

        $this->assertNotNull($text);
        $this->assertStringStartsWith(config('app.name')."\n\n", $text);
        $this->assertStringContainsString('Firefox on Windows', $text);
        $this->assertDoesNotMatchRegularExpression('/<[a-z][^>]*>/i', $text);
    }

    /**
     * The routes are only registered while running locally, so register
     * them again as they'd be there.
     */
    public function test_the_gallery_pages_while_running_locally()
    {
        $this->app['env'] = 'local';
        Route::middleware('web')->group(base_path('routes/web.php'));
        Route::getRoutes()->refreshNameLookups();

        $this->get('/emails')
            ->assertOk()
            ->assertSeeInOrder(EmailGallery::GROUPS)
            ->assertSee('data-email="new_device"', false);

        $this->get('/emails')->assertHeader('X-Frame-Options', 'DENY');

        // The gallery's iframes show them, from the same site only.
        $this->get('/emails/new_device')
            ->assertOk()
            ->assertSee('<!DOCTYPE html>', false)
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $this->get('/emails/new_device/text')
            ->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=utf-8')
            ->assertSee('Firefox on Windows');

        $this->get('/emails/not_an_email')->assertNotFound();
    }

    public function test_the_email_gallery_is_only_there_while_developing()
    {
        $this->get('/emails')->assertNotFound();
        $this->get('/emails/new_device')->assertNotFound();
    }

    public function test_the_built_views_are_up_to_date_with_their_templates()
    {
        foreach (File::files(resource_path('emails/keyring')) as $template) {
            $name = $template->getFilenameWithoutExtension();

            $this->assertFileExists(resource_path("views/emails/keyring/{$name}.blade.php"), "Run `npm run emails` to build {$name}.");
            $this->assertFileExists(resource_path("views/emails/keyring/text/{$name}.blade.php"));
        }
    }
}
