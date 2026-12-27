<?php

namespace Tests\Feature;

use App\Enums\ElectionStatus;
use App\Enums\ElectionType;
use App\Enums\Permission;
use App\Models\Election;
use App\Models\Party;
use App\Models\State;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ElectionWriteScopeTest extends TestCase
{
    use RefreshDatabase;

    private State $bauchi;

    private State $kano;

    private User $stateOfficer;

    private Election $bauchiElection;

    private Election $kanoElection;

    protected function setUp(): void
    {
        parent::setUp();

        $this->bauchi = State::factory()->create(['name' => 'Bauchi Scope', 'code' => 'BS']);
        $this->kano = State::factory()->create(['name' => 'Kano Scope', 'code' => 'KS']);

        $this->stateOfficer = User::factory()->create([
            'role' => 'state_admin',
            'status' => 'active',
            'state_id' => $this->bauchi->id,
        ]);
        $this->stateOfficer->permissions()->create(['permission' => Permission::ElectionsManage->value, 'granted' => true]);
        $this->stateOfficer->permissions()->create(['permission' => Permission::CandidatesManage->value, 'granted' => true]);

        $this->bauchiElection = Election::factory()->create([
            'name' => 'Bauchi Scope Governorship',
            'slug' => 'bauchi-scope-governorship',
            'type' => ElectionType::Governorship->value,
            'state_id' => $this->bauchi->id,
            'status' => ElectionStatus::Upcoming->value,
        ]);
        $this->kanoElection = Election::factory()->create([
            'name' => 'Kano Scope Governorship',
            'slug' => 'kano-scope-governorship',
            'type' => ElectionType::Governorship->value,
            'state_id' => $this->kano->id,
            'status' => ElectionStatus::Upcoming->value,
        ]);
    }

    private function electionPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Renamed Election',
            'slug' => 'renamed-election',
            'type' => ElectionType::Governorship->value,
            'status' => ElectionStatus::Upcoming->value,
            'election_date' => '2027-02-06',
            'description' => 'Scope probe',
            'is_demo' => false,
        ], $overrides);
    }

    private function candidatePayload(Election $election, array $overrides = []): array
    {
        return array_merge([
            'name' => 'Scope Probe Candidate',
            'election_id' => $election->id,
            'party_id' => Party::factory()->create()->id,
            'state_id' => null,
            'running_mate' => 'Probe Mate',
            'declared_votes' => 10,
            'is_demo' => false,
        ], $overrides);
    }

    public function test_state_officer_cannot_update_another_states_election(): void
    {
        $this->actingAs($this->stateOfficer)
            ->put("/admin/elections/{$this->kanoElection->slug}", $this->electionPayload())
            ->assertForbidden();

        $this->assertSame('Kano Scope Governorship', $this->kanoElection->fresh()->name);
    }

    public function test_state_officer_can_update_own_state_election(): void
    {
        $this->actingAs($this->stateOfficer)
            ->put("/admin/elections/{$this->bauchiElection->slug}", $this->electionPayload())
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame('Renamed Election', $this->bauchiElection->fresh()->name);
        $this->assertSame($this->bauchi->id, $this->bauchiElection->fresh()->state_id);
    }

    public function test_state_officer_cannot_create_candidate_for_another_states_election(): void
    {
        $this->actingAs($this->stateOfficer)
            ->post('/admin/candidates', $this->candidatePayload($this->kanoElection))
            ->assertForbidden();

        $this->assertDatabaseMissing('election_candidates', ['name' => 'Scope Probe Candidate']);
    }

    public function test_state_officer_can_create_candidate_for_own_state_election(): void
    {
        $this->actingAs($this->stateOfficer)
            ->post('/admin/candidates', $this->candidatePayload($this->bauchiElection))
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('election_candidates', [
            'name' => 'Scope Probe Candidate',
            'election_id' => $this->bauchiElection->id,
        ]);
    }

    public function test_national_admin_can_update_any_states_election(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);

        $this->actingAs($admin)
            ->put("/admin/elections/{$this->kanoElection->slug}", $this->electionPayload())
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame('Renamed Election', $this->kanoElection->fresh()->name);
    }
}
