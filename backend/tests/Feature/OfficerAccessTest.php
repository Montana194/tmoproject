<?php

namespace Tests\Feature;

use App\Models\Driver;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class OfficerAccessTest extends TestCase
{
    use RefreshDatabase;

    private function officerPayload(array $overrides = []): array
    {
        return array_replace([
            'name' => 'Maria Santos',
            'email' => 'maria.officer@example.test',
            'password' => 'Officer-password-123',
            'password_confirmation' => 'Officer-password-123',
        ], $overrides);
    }

    private function officer(array $overrides = []): User
    {
        return User::factory()->create(array_replace([
            'role' => 'officer',
            'password' => 'Officer-password-123',
        ], $overrides));
    }

    private function mobileCredentials(User $user, array $overrides = []): array
    {
        return array_replace([
            'email' => $user->email,
            'password' => 'Officer-password-123',
            'device_name' => 'TMO test phone',
        ], $overrides);
    }

    private function bearer(string $token): static
    {
        // Laravel's test client reuses the application between requests. Clear
        // cached guards so each request must actually authenticate its token.
        Auth::forgetGuards();
        Auth::shouldUse('web');
        $this->flushHeaders();

        return $this->withToken($token);
    }

    public function test_admin_can_create_an_officer_without_exposing_the_password(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $response = $this->postJson('/api/officers', $this->officerPayload([
            'email' => '  Maria.Officer@Example.Test  ',
        ]))->assertCreated()
            ->assertJsonPath('data.name', 'Maria Santos')
            ->assertJsonPath('data.email', 'maria.officer@example.test')
            ->assertJsonPath('data.role', 'officer')
            ->assertJsonMissingPath('data.password')
            ->assertJsonMissingPath('data.remember_token');

        $officer = User::findOrFail($response->json('data.id'));
        $this->assertTrue(Hash::check('Officer-password-123', $officer->password));
        $this->assertNotSame('Officer-password-123', $officer->password);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_admin_officer_list_is_paginated_searchable_and_excludes_admins(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'name' => 'Maria Admin',
            'email' => 'maria.admin@example.test',
        ]);
        $match = $this->officer([
            'name' => 'Maria Santos',
            'email' => 'patrol.zero0@example.test',
        ]);
        User::factory()->count(15)->create(['role' => 'officer', 'name' => 'Other Officer']);
        $this->actingAs($admin);

        $this->getJson('/api/officers')->assertOk()
            ->assertJsonPath('total', 16)->assertJsonCount(15, 'data')
            ->assertJsonMissing(['id' => $admin->id])
            ->assertJsonMissingPath('data.0.password');
        $this->getJson('/api/officers?page=2')->assertOk()
            ->assertJsonPath('total', 16)->assertJsonCount(1, 'data');
        $this->getJson('/api/officers?search=Maria')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $match->id);
        $this->getJson('/api/officers?search=zero0')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.email', $match->email);
        $this->getJson('/api/officers?page=0')->assertUnprocessable()
            ->assertJsonValidationErrors('page');
    }

    public function test_officer_creation_validates_fields_and_cannot_escalate_roles(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->postJson('/api/officers', [])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'password']);
        $this->postJson('/api/officers', $this->officerPayload([
            'email' => 'not-an-email',
            'password' => 'short',
            'password_confirmation' => 'short',
        ]))->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);
        $this->postJson('/api/officers', $this->officerPayload([
            'password_confirmation' => 'different-password',
        ]))->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->postJson('/api/officers', $this->officerPayload([
            'role' => 'admin',
        ]))->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertDatabaseCount('users', 1);
    }

    public function test_officer_creation_rejects_duplicate_emails_after_normalization(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->postJson('/api/officers', $this->officerPayload())->assertCreated();
        $this->postJson('/api/officers', $this->officerPayload([
            'email' => '  MARIA.OFFICER@EXAMPLE.TEST  ',
        ]))->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('users', 2);
    }

    public function test_only_admins_can_manage_officers(): void
    {
        $this->getJson('/api/officers')->assertUnauthorized();
        $this->postJson('/api/officers', $this->officerPayload())->assertUnauthorized();

        $officer = $this->officer();
        $this->actingAs($officer);
        $this->getJson('/api/officers')->assertForbidden();
        $this->postJson('/api/officers', $this->officerPayload())->assertForbidden();

        $token = $officer->createToken('Phone', ['mobile:access'], now()->addDays(7));
        $this->bearer($token->plainTextToken)->getJson('/api/officers')->assertForbidden();
        $this->bearer($token->plainTextToken)->postJson('/api/officers', $this->officerPayload())
            ->assertForbidden();
        $this->assertDatabaseCount('users', 1);
    }

    public function test_officer_web_login_is_rejected_and_leaves_no_authenticated_session(): void
    {
        $officer = $this->officer();
        $response = $this->postJson('/api/login', [
            'email' => $officer->email,
            'password' => 'Officer-password-123',
        ])->assertForbidden();

        $this->assertStringContainsString('mobile', strtolower($response->json('message')));
        $this->assertGuest('web');
        $this->assertDatabaseCount('personal_access_tokens', 0);
        Auth::forgetGuards();
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_officer_sessions_cannot_access_any_administrator_data_routes(): void
    {
        $driver = Driver::factory()->create();
        $this->actingAs($this->officer());

        foreach ([
            '/api/user',
            '/api/dashboard',
            '/api/drivers',
            "/api/drivers/{$driver->id}",
            "/api/drivers/{$driver->id}/tickets",
        ] as $path) {
            $this->getJson($path)->assertForbidden();
        }

        $this->postJson('/api/drivers', [])->assertForbidden();
        $this->putJson("/api/drivers/{$driver->id}", [])->assertForbidden();
        $this->deleteJson("/api/drivers/{$driver->id}")->assertForbidden();
    }

    public function test_mobile_login_issues_a_scoped_expiring_token_for_an_officer(): void
    {
        $this->freezeTime();
        $officer = $this->officer();

        $response = $this->postJson('/api/mobile/login', $this->mobileCredentials($officer))
            ->assertOk()
            ->assertJsonPath('data.user.id', $officer->id)
            ->assertJsonPath('data.user.role', 'officer')
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonMissingPath('data.user.password')
            ->assertJsonMissingPath('data.user.remember_token');

        $plainTextToken = $response->json('data.token');
        $this->assertIsString($plainTextToken);
        $token = PersonalAccessToken::findToken($plainTextToken);
        $this->assertNotNull($token);
        $this->assertSame($officer->id, $token->tokenable_id);
        $this->assertSame('TMO test phone', $token->name);
        $this->assertSame(['mobile:access'], $token->abilities);
        $this->assertNotSame($plainTextToken, $token->token);
        $this->assertSame(now()->addDays(7)->timestamp, $token->expires_at->timestamp);
        $this->assertSame(now()->addDays(7)->timestamp, Carbon::parse($response->json('data.expires_at'))->timestamp);
        $this->assertGuest('web');

        $this->bearer($plainTextToken)->getJson('/api/mobile/user')->assertOk()
            ->assertJsonPath('data.id', $officer->id)
            ->assertJsonMissingPath('data.password');
    }

    public function test_mobile_login_validates_credentials_and_refuses_admin_tokens(): void
    {
        $officer = $this->officer();
        $admin = User::factory()->create([
            'role' => 'admin',
            'password' => 'Officer-password-123',
        ]);

        $this->postJson('/api/mobile/login', [])->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password', 'device_name']);
        $this->postJson('/api/mobile/login', $this->mobileCredentials($officer, [
            'password' => 'incorrect-password',
        ]))->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson('/api/mobile/login', $this->mobileCredentials($admin))
            ->assertForbidden();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertGuest('web');
    }

    public function test_mobile_login_is_rate_limited_after_five_attempts(): void
    {
        $officer = $this->officer();
        $credentials = $this->mobileCredentials($officer, ['password' => 'incorrect-password']);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/mobile/login', $credentials)->assertUnprocessable();
        }
        $this->postJson('/api/mobile/login', $credentials)->assertTooManyRequests();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_mobile_tokens_can_read_driver_search_details_and_ticket_history(): void
    {
        $officer = $this->officer();
        $driver = Driver::factory()->create(['first_name' => 'Maria', 'last_name' => 'Santos']);
        Driver::factory()->create(['first_name' => 'Ben', 'last_name' => 'Cruz']);
        foreach ([1, 2] as $number) {
            Ticket::create([
                'ticket_number' => "MOBILE-$number",
                'driver_id' => $driver->id,
                'officer_id' => $officer->id,
                'violation' => 'Illegal parking',
                'location' => 'Bongabong',
                'fine_amount' => 500,
                'issued_at' => now(),
            ]);
        }
        $token = $officer->createToken('Phone', ['mobile:access'], now()->addDays(7))->plainTextToken;

        $this->bearer($token)->getJson('/api/mobile/drivers?search=Santos')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $driver->id);
        $this->bearer($token)->getJson("/api/mobile/drivers/{$driver->id}")->assertOk()
            ->assertJsonPath('data.first_name', 'Maria')->assertJsonPath('repeat_offender', true);
        $this->bearer($token)->getJson("/api/mobile/drivers/{$driver->id}/tickets")->assertOk()
            ->assertJsonPath('total', 2)->assertJsonPath('data.0.officer.name', $officer->name);

        $driver->delete();
        $this->bearer($token)->getJson("/api/mobile/drivers/{$driver->id}/tickets")->assertOk()
            ->assertJsonPath('total', 2);
        $this->bearer($token)->getJson('/api/mobile/drivers/999999')->assertNotFound();
    }

    public function test_mobile_tokens_cannot_access_web_admin_endpoints_or_write_driver_records(): void
    {
        $driver = Driver::factory()->create();
        $token = $this->officer()->createToken('Phone', ['mobile:access'], now()->addDays(7))->plainTextToken;

        foreach ([
            '/api/user',
            '/api/dashboard',
            '/api/drivers',
            "/api/drivers/{$driver->id}",
            "/api/drivers/{$driver->id}/tickets",
        ] as $path) {
            $this->bearer($token)->getJson($path)->assertForbidden();
        }
        $this->bearer($token)->postJson('/api/drivers', [])->assertForbidden();
        $this->bearer($token)->putJson("/api/drivers/{$driver->id}", [])->assertForbidden();
        $this->bearer($token)->deleteJson("/api/drivers/{$driver->id}")->assertForbidden();
        $this->bearer($token)->postJson('/api/mobile/drivers', [])->assertUnprocessable();
        $this->bearer($token)->putJson("/api/mobile/drivers/{$driver->id}", [])->assertStatus(405);
        $this->bearer($token)->deleteJson("/api/mobile/drivers/{$driver->id}")->assertStatus(405);
        $this->assertDatabaseHas('drivers', ['id' => $driver->id, 'deleted_at' => null]);
    }

    public function test_mobile_routes_reject_missing_tokens_even_for_authenticated_web_users(): void
    {
        $driver = Driver::factory()->create();
        $paths = [
            '/api/mobile/user',
            '/api/mobile/drivers',
            "/api/mobile/drivers/{$driver->id}",
            "/api/mobile/drivers/{$driver->id}/tickets",
        ];

        foreach ($paths as $path) {
            $this->getJson($path)->assertUnauthorized();
        }
        $this->postJson('/api/mobile/logout')->assertUnauthorized();

        foreach (['officer', 'admin'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]), 'web');
            foreach ($paths as $path) {
                $this->getJson($path)->assertForbidden();
            }
            $this->postJson('/api/mobile/logout')->assertForbidden();
        }
    }

    public function test_mobile_routes_reject_expired_revoked_and_invalid_bearer_tokens(): void
    {
        $officer = $this->officer();
        $expired = $officer->createToken('Expired phone', ['mobile:access'], now()->subMinute());
        $revoked = $officer->createToken('Revoked phone', ['mobile:access'], now()->addDay());
        $revoked->accessToken->delete();

        foreach ([$expired->plainTextToken, $revoked->plainTextToken, 'invalid-token'] as $token) {
            $this->bearer($token)->getJson('/api/mobile/user')->assertUnauthorized();
            $this->bearer($token)->getJson('/api/mobile/drivers')->assertUnauthorized();
        }
    }

    public function test_mobile_routes_enforce_both_officer_role_and_mobile_token_ability(): void
    {
        $officer = $this->officer();
        $unscoped = $officer->createToken('Other integration', ['drivers:read'], now()->addDay());
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('Admin phone', ['mobile:access'], now()->addDay());

        foreach ([$unscoped->plainTextToken, $adminToken->plainTextToken] as $token) {
            $this->bearer($token)->getJson('/api/mobile/user')->assertForbidden();
            $this->bearer($token)->getJson('/api/mobile/drivers')->assertForbidden();
            $this->bearer($token)->postJson('/api/mobile/logout')->assertForbidden();
        }

        $this->assertDatabaseCount('personal_access_tokens', 2);
    }

    public function test_mobile_logout_revokes_only_the_token_used_for_that_request(): void
    {
        $officer = $this->officer();
        $phone = $officer->createToken('Phone', ['mobile:access'], now()->addDays(7));
        $tablet = $officer->createToken('Tablet', ['mobile:access'], now()->addDays(7));

        $this->bearer($phone->plainTextToken)->postJson('/api/mobile/logout')->assertNoContent();
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $phone->accessToken->id]);
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $tablet->accessToken->id]);
        $this->bearer($phone->plainTextToken)->getJson('/api/mobile/user')->assertUnauthorized();
        $this->bearer($tablet->plainTextToken)->getJson('/api/mobile/user')->assertOk()
            ->assertJsonPath('data.id', $officer->id);
    }
}
