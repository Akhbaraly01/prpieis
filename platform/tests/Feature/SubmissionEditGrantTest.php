<?php

namespace Tests\Feature;

use App\Enums\ElectionStatus;
use App\Enums\ElectionType;
use App\Enums\SubmissionStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Election;
use App\Models\Lga;
use App\Models\Party;
use App\Models\PollingUnit;
use App\Models\ResultSubmission;
use App\Models\State;
use App\Models\SubmissionEditGrant;
use App\Models\User;
use App\Models\Ward;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SubmissionEditGrantTest extends TestCase
{
    use RefreshDatabase;

    private function makeSubmission(SubmissionStatus $status = SubmissionStatus::Pending): ResultSubmission
    {
        $suffix = strtoupper(substr(uniqid(), -6));
        $state = State::factory()->create(['name' => 'Lagos '.$suffix, 'code' => 'L'.$suffix]);
        $lga = Lga::factory()->create(['state_id' => $state->id]);
        $ward = Ward::factory()->create(['lga_id' => $lga->id]);
        $pu = PollingUnit::factory()->create(['ward_id' => $ward->id, 'code' => 'PU-'.$suffix]);
        $party = Party::factory()->create(['acronym' => 'P'.substr($suffix, 0, 5)]);
        $election = Election::factory()->create([
            'name' => 'Lagos Governorship Election',
            'type' => ElectionType::Governorship,
            'state_id' => $state->id,
            'status' => ElectionStatus::Upcoming,
            'is_demo' => false,
        ]);
        $submitter = User::factory()->create(['role' => UserRole::Agent]);

        $submission = ResultSubmission::create([
            'election_id' => $election->id,
            'polling_unit_id' => $pu->id,
            'submitted_by' => $submitter->id,
            'status' => $status,
            'notes' => 'original notes',
        ]);

        return $submission;
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => UserRole::SuperAdmin]);
    }

    public function test_admin_can_grant_and_agent_can_view_and_edit_pending_submission(): void
    {
        $submission = $this->makeSubmission();
        $grantee = User::factory()->create(['role' => UserRole::Agent]);
        $admin = $this->admin();

        $this->actingAs($grantee)
            ->get(route('submission.show', $submission))
            ->assertForbidden();
        $this->actingAs($grantee)
            ->put(route('submission.update', $submission), ['notes' => 'agent edit'])
            ->assertForbidden();

        $this->actingAs($admin)
            ->post(route('submission.edit-grants.store', $submission), [
                'user_id' => $grantee->id,
                'expires_at' => now()->addHour()->toDateTimeString(),
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas('submission_edit_grants', [
            'submission_id' => $submission->id,
            'user_id' => $grantee->id,
            'granted_by' => $admin->id,
            'revoked_at' => null,
        ]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'submission.edit_granted']);

        $this->actingAs($grantee)
            ->get(route('submission.show', $submission))
            ->assertOk();
        $this->actingAs($grantee)
            ->put(route('submission.update', $submission), ['notes' => 'agent edit'])
            ->assertSessionHasNoErrors()
            ->assertRedirect();
        $this->assertDatabaseHas('result_submissions', [
            'id' => $submission->id,
            'notes' => 'agent edit',
        ]);
    }

    public function test_admin_still_edits_pending_submission_without_a_grant(): void
    {
        $submission = $this->makeSubmission();
        $admin = $this->admin();

        $this->actingAs($admin)
            ->put(route('submission.update', $submission), ['notes' => 'admin edit'])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas('result_submissions', [
            'id' => $submission->id,
            'notes' => 'admin edit',
        ]);
    }

    public function test_expired_grant_blocks_view_and_edit_and_can_be_refreshed(): void
    {
        $submission = $this->makeSubmission();
        $grantee = User::factory()->create(['role' => UserRole::Agent]);
        $admin = $this->admin();

        SubmissionEditGrant::create([
            'submission_id' => $submission->id,
            'user_id' => $grantee->id,
            'granted_by' => $admin->id,
            'expires_at' => now()->subMinute(),
        ]);

        $this->actingAs($grantee)
            ->get(route('submission.show', $submission))
            ->assertForbidden();
        $this->actingAs($grantee)
            ->put(route('submission.update', $submission), ['notes' => 'expired edit'])
            ->assertForbidden();

        $this->actingAs($admin)
            ->post(route('submission.edit-grants.store', $submission), [
                'user_id' => $grantee->id,
                'expires_at' => now()->addHour()->toDateTimeString(),
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertSame(1, SubmissionEditGrant::query()->where('submission_id', $submission->id)->count());
        $this->assertTrue(SubmissionEditGrant::query()->first()->isActive());

        $this->actingAs($grantee)
            ->put(route('submission.update', $submission), ['notes' => 'refreshed edit'])
            ->assertSessionHasNoErrors()
            ->assertRedirect();
    }

    public function test_revoked_grant_is_permanent_and_blocks_regrant(): void
    {
        $submission = $this->makeSubmission();
        $grantee = User::factory()->create(['role' => UserRole::Agent]);
        $admin = $this->admin();

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $grantee->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasNoErrors();

        $grant = SubmissionEditGrant::query()->firstOrFail();

        $this->actingAs($admin)
            ->delete(route('submission.edit-grants.destroy', [$submission, $grant]))
            ->assertRedirect()
            ->assertSessionHas('success');
        $this->assertDatabaseHas('submission_edit_grants', [
            'id' => $grant->id,
            'revoked_by' => $admin->id,
        ]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'submission.edit_revoked']);

        $this->actingAs($grantee)
            ->get(route('submission.show', $submission))
            ->assertForbidden();
        $this->actingAs($grantee)
            ->put(route('submission.update', $submission), ['notes' => 'revoked edit'])
            ->assertForbidden();

        $this->actingAs($admin)
            ->post(route('submission.edit-grants.store', $submission), [
                'user_id' => $grantee->id,
                'expires_at' => now()->addHour()->toDateTimeString(),
            ])
            ->assertSessionHasErrors('user_id');

        $this->assertNotNull($grant->fresh()->revoked_at);
    }

    public function test_only_one_active_grant_per_submission_and_revoke_allows_another_agent(): void
    {
        $submission = $this->makeSubmission();
        $first = User::factory()->create(['role' => UserRole::Agent]);
        $second = User::factory()->create(['role' => UserRole::Agent]);
        $admin = $this->admin();

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $first->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasNoErrors();

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $second->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasErrors('user_id');

        $grant = SubmissionEditGrant::query()->firstOrFail();
        $this->actingAs($admin)->delete(route('submission.edit-grants.destroy', [$submission, $grant]));

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $second->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasNoErrors();

        $this->actingAs($first)
            ->get(route('submission.show', $submission))
            ->assertForbidden();
        $this->actingAs($second)
            ->get(route('submission.show', $submission))
            ->assertOk();
    }

    public function test_grant_requires_an_active_agent_or_ward_head_with_an_active_role(): void
    {
        $submission = $this->makeSubmission();
        $admin = $this->admin();

        $suspended = User::factory()->create(['role' => UserRole::Agent, 'status' => UserStatus::Suspended]);
        $expiredRole = User::factory()->create([
            'role' => UserRole::Agent,
            'role_expires_at' => now()->subDay(),
        ]);
        $viewer = User::factory()->create(['role' => UserRole::Viewer]);
        $wardHead = User::factory()->create(['role' => UserRole::SuperAgent]);

        foreach ([$suspended, $expiredRole, $viewer] as $ineligible) {
            $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
                'user_id' => $ineligible->id,
                'expires_at' => now()->addHour()->toDateTimeString(),
            ])->assertSessionHasErrors('user_id');
        }

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $wardHead->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasNoErrors();
    }

    public function test_non_admin_cannot_grant_or_revoke_and_non_pending_submissions_are_locked(): void
    {
        $submission = $this->makeSubmission();
        $grantee = User::factory()->create(['role' => UserRole::Agent]);
        $otherAgent = User::factory()->create(['role' => UserRole::Agent]);
        $admin = $this->admin();

        $this->actingAs($otherAgent)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $grantee->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertForbidden();

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $grantee->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasNoErrors();
        $grant = SubmissionEditGrant::query()->firstOrFail();

        $this->actingAs($otherAgent)
            ->delete(route('submission.edit-grants.destroy', [$submission, $grant]))
            ->assertForbidden();

        $verified = $this->makeSubmission(SubmissionStatus::Verified);
        $this->actingAs($admin)->post(route('submission.edit-grants.store', $verified), [
            'user_id' => $grantee->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasErrors('submission');

        $this->actingAs($admin)
            ->put(route('submission.update', $verified), ['notes' => 'should not edit'])
            ->assertForbidden();
    }

    public function test_grant_belongs_to_a_single_submission(): void
    {
        $submission = $this->makeSubmission();
        $anotherSubmission = $this->makeSubmission();
        $grantee = User::factory()->create(['role' => UserRole::Agent]);
        $admin = $this->admin();

        $this->actingAs($admin)->post(route('submission.edit-grants.store', $submission), [
            'user_id' => $grantee->id,
            'expires_at' => now()->addHour()->toDateTimeString(),
        ])->assertSessionHasNoErrors();
        $grant = SubmissionEditGrant::query()->firstOrFail();

        $this->actingAs($admin)
            ->delete(route('submission.edit-grants.destroy', [$anotherSubmission, $grant]))
            ->assertNotFound();
        $this->assertNull($grant->fresh()->revoked_at);
    }
}
