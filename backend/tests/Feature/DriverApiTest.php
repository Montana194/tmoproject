<?php
namespace Tests\Feature;

use App\Models\Driver;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DriverApiTest extends TestCase
{
    use RefreshDatabase;
    private function payload(): array { return ['first_name' => 'Maria', 'last_name' => 'Santos', 'license_number' => 'N01-23-123456', 'phone' => '09171234567', 'address' => 'Bongabong, Oriental Mindoro', 'date_of_birth' => '1995-03-20']; }
    public function test_guests_cannot_access_private_endpoints(): void
    {
        foreach (['/api/drivers', '/api/dashboard', '/api/user', '/api/drivers/1/tickets'] as $path) $this->getJson($path)->assertUnauthorized();
        $this->postJson('/api/drivers', $this->payload())->assertUnauthorized();
        $this->putJson('/api/drivers/1', $this->payload())->assertUnauthorized();
        $this->deleteJson('/api/drivers/1')->assertUnauthorized();
    }
    public function test_admin_crud_search_and_soft_deletion(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $id = $this->postJson('/api/drivers', $this->payload())->assertCreated()->json('data.id');
        $this->getJson('/api/drivers?search=Santos')->assertOk()->assertJsonPath('total', 1);
        $this->getJson("/api/drivers/$id")->assertOk()->assertJsonPath('data.first_name', 'Maria');
        $this->putJson("/api/drivers/$id", [...$this->payload(), 'first_name' => 'Ana'])->assertOk()->assertJsonPath('data.first_name', 'Ana');
        $this->deleteJson("/api/drivers/$id")->assertNoContent();
        $this->assertSoftDeleted('drivers', ['id' => $id]);
        $this->getJson('/api/drivers')->assertJsonPath('total', 0);
        $this->getJson('/api/drivers?status=inactive')->assertJsonPath('total', 1);
        $this->getJson("/api/drivers/$id")->assertOk();
        $this->putJson("/api/drivers/$id", $this->payload())->assertNotFound();
        $this->postJson('/api/drivers', $this->payload())->assertUnprocessable()->assertJsonValidationErrors('license_number');
    }
    public function test_officer_cannot_access_web_driver_endpoints(): void
    {
        $driver = Driver::factory()->create();
        $this->actingAs(User::factory()->create(['role' => 'officer']));
        $this->getJson('/api/drivers')->assertForbidden();
        $this->getJson("/api/drivers/{$driver->id}")->assertForbidden();
        $this->postJson('/api/drivers', $this->payload())->assertForbidden();
        $this->putJson("/api/drivers/{$driver->id}", $this->payload())->assertForbidden();
        $this->deleteJson("/api/drivers/{$driver->id}")->assertForbidden();
    }
    public function test_invalid_role_is_denied(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'unknown']));
        $this->getJson('/api/drivers')->assertForbidden();
    }
    public function test_search_accepts_zero_as_a_real_query(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        Driver::factory()->create(['first_name' => 'Ana', 'last_name' => 'Cruz', 'license_number' => 'ABC-0']);
        Driver::factory()->create(['first_name' => 'Ben', 'last_name' => 'Reyes', 'license_number' => 'ABC-1']);
        $this->getJson('/api/drivers?search=0')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.license_number', 'ABC-0');
    }
    public function test_validation_missing_records_and_pagination(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->postJson('/api/drivers', [])->assertUnprocessable()->assertJsonValidationErrors(['first_name', 'last_name', 'license_number', 'phone', 'address', 'date_of_birth']);
        $this->postJson('/api/drivers', [...$this->payload(), 'phone' => 'abc', 'date_of_birth' => '2099-01-01'])->assertUnprocessable()->assertJsonValidationErrors(['phone', 'date_of_birth']);
        $this->getJson('/api/drivers/999999')->assertNotFound();
        Driver::factory()->count(16)->create();
        $this->getJson('/api/drivers?page=2')->assertJsonCount(1, 'data')->assertJsonPath('total', 16);
    }
    public function test_history_and_statistics_survive_deactivation(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);
        $driver = Driver::factory()->create();
        foreach ([1, 2] as $number) Ticket::create(['ticket_number' => "TEST-$number", 'driver_id' => $driver->id, 'officer_id' => $officer->id, 'violation' => 'Illegal parking', 'location' => 'Bongabong', 'fine_amount' => 500, 'issued_at' => now()]);
        $driver->delete();
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->getJson("/api/drivers/{$driver->id}")->assertJsonPath('repeat_offender', true);
        $this->getJson("/api/drivers/{$driver->id}/tickets")->assertOk()->assertJsonPath('total', 2)->assertJsonPath('data.0.officer.name', $officer->name);
        $this->getJson('/api/dashboard')->assertJsonPath('data.total_tickets', 2)->assertJsonPath('data.repeat_offenders', 1)->assertJsonPath('data.active_drivers', 0);
        $this->assertNotNull(Ticket::first()->driver);
    }
    public function test_login_validation_logout_and_rate_limit(): void
    {
        User::factory()->create(['email' => 'admin@example.test', 'password' => 'Test-password-123', 'role' => 'admin']);
        $this->postJson('/api/login', [])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'admin@example.test', 'password' => 'incorrect'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'admin@example.test', 'password' => 'Test-password-123'])->assertOk()->assertJsonPath('data.role', 'admin')->assertJsonMissingPath('data.password');
        $this->assertAuthenticated();
        $this->postJson('/api/logout')->assertNoContent();
        $this->assertGuest('web');
        for ($i = 0; $i < 6; $i++) $response = $this->postJson('/api/login', ['email' => 'admin@example.test', 'password' => 'incorrect']);
        $response->assertTooManyRequests();
    }
}
