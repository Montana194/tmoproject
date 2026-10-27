<?php

namespace Tests\Feature;

use App\Models\Driver;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class OfficerWebsiteTest extends TestCase
{
    use RefreshDatabase;

    public function test_officer_website_login_uses_a_session_and_rejects_admin_access(): void
    {
        $officer = User::factory()->create(['role' => 'officer', 'password' => 'Officer-password-123']);
        $this->postJson('/api/officer/login', ['email' => $officer->email, 'password' => 'Officer-password-123'])->assertOk()->assertJsonMissingPath('data.password');
        $this->assertAuthenticatedAs($officer, 'web');
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->getJson('/api/officer/user')->assertOk();
        $this->getJson('/api/officers')->assertForbidden();
        $this->getJson('/api/reports?from=2026-01-01&to=2026-12-31')->assertForbidden();
        $this->postJson('/api/officer/logout')->assertNoContent();
        $this->assertGuest('web');
    }

    public function test_ticket_submission_is_idempotent_and_preserves_the_officer_identity(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);
        $this->actingAs($officer, 'web');
        $driver = Driver::factory()->create();
        $payload = ['driver_id' => $driver->id, 'violation' => 'Illegal parking', 'location' => 'Bongabong', 'fine_amount' => 500, 'request_id' => (string) Str::uuid(), 'officer_id' => 9999, 'status' => 'paid'];
        $response = $this->postJson('/api/officer/tickets', $payload)->assertCreated()->assertJsonPath('data.officer_id', $officer->id)->assertJsonPath('data.status', 'unpaid')->assertJsonPath('data.notification.status', 'queued');
        $this->postJson('/api/officer/tickets', $payload)->assertOk()->assertJsonPath('data.id', $response->json('data.id'));
        $this->assertDatabaseCount('tickets', 1);
        $this->assertDatabaseCount('sms_notifications', 1);
        $this->getJson('/api/officer/dashboard')->assertOk()->assertJsonPath('data.tickets_today', 1)->assertJsonPath('data.drivers_today', 1);
        $this->actingAs(User::factory()->create(['role' => 'officer']), 'web');
        $this->getJson('/api/officer/tickets')->assertOk()->assertJsonPath('total', 0);
        $this->postJson('/api/officer/tickets', $payload)->assertConflict();
        $this->actingAs(User::factory()->create(['role' => 'admin']), 'web');
        $this->getJson('/api/tickets')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/reports?from='.now()->subDay()->toDateString().'&to='.now()->addDay()->toDateString())->assertOk()->assertJsonPath('data.total_tickets', 1);
        $this->postJson('/api/officer/tickets', $payload)->assertForbidden();
    }

    public function test_officer_registration_validates_duplicates_and_inactive_ticket_targets(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'officer']), 'web');
        $payload = ['first_name' => 'Test', 'last_name' => 'Driver', 'license_number' => 'TEST-123', 'phone' => '09123456789', 'address' => 'Bongabong', 'date_of_birth' => '1990-01-01'];
        $response = $this->postJson('/api/officer/drivers', $payload)->assertCreated();
        $this->postJson('/api/officer/drivers', $payload)->assertUnprocessable()->assertJsonValidationErrors('license_number');
        Driver::findOrFail($response->json('data.id'))->delete();
        $this->postJson('/api/officer/tickets', ['driver_id' => $response->json('data.id'), 'violation' => '', 'location' => '', 'fine_amount' => -1, 'request_id' => 'invalid'])->assertUnprocessable()->assertJsonValidationErrors(['driver_id', 'violation', 'location', 'fine_amount', 'request_id']);
        $this->assertDatabaseCount('tickets', 0);
    }
}
