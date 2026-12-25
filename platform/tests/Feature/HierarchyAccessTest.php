<?php

namespace Tests\Feature;

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\Lga;
use App\Models\PollingUnit;
use App\Models\State;
use App\Models\User;
use App\Models\Ward;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Command-chain visibility must stay inside the signed-in officer's own
 * placement: heads see the people under them (with contact details), and
 * nobody sees another area's officers, wards or EC8 uploads.
 */
class HierarchyAccessTest extends TestCase
{
    use RefreshDatabase;

    private State $homeState;

    private Lga $homeLga;

    private Ward $homeWard;

    private PollingUnit $homeUnit;

    private State $foreignState;

    private Ward $foreignWard;

    protected function setUp(): void
    {
        parent::setUp();

        $this->homeState = State::factory()->create(['name' => 'Bauchi', 'code' => 'BA']);
        $this->homeLga = Lga::factory()->create(['state_id' => $this->homeState->id]);
        $this->homeWard = Ward::factory()->create(['lga_id' => $this->homeLga->id]);
        $this->homeUnit = PollingUnit::factory()->create(['ward_id' => $this->homeWard->id]);

        $this->foreignState = State::factory()->create(['name' => 'Kano', 'code' => 'KN']);
        $foreignLga = Lga::factory()->create(['state_id' => $this->foreignState->id]);
        $this->foreignWard = Ward::factory()->create(['lga_id' => $foreignLga->id]);
        PollingUnit::factory()->create(['ward_id' => $this->foreignWard->id]);
    }

    private function placedUser(UserRole $role, string $level): User
    {
        $attributes = [
            'role' => $role->value,
            'status' => 'active',
            'phone' => '08030000000',
        ];

        return match ($level) {
            'state' => User::factory()->create([...$attributes, 'state_id' => $this->homeState->id]),
            'lga' => User::factory()->create([...$attributes, 'state_id' => $this->homeState->id, 'lga_id' => $this->homeLga->id]),
            'ward' => User::factory()->create([...$attributes, 'state_id' => $this->homeState->id, 'lga_id' => $this->homeLga->id, 'ward_id' => $this->homeWard->id]),
            'polling_unit' => User::factory()->create([...$attributes, 'state_id' => $this->homeState->id, 'lga_id' => $this->homeLga->id, 'ward_id' => $this->homeWard->id, 'polling_unit_id' => $this->homeUnit->id]),
            default => User::factory()->create($attributes),
        };
    }

    public function test_state_head_sees_underlings_with_contacts_but_no_foreign_tree(): void
    {
        $head = $this->placedUser(UserRole::StateAdmin, 'state');
        $this->placedUser(UserRole::LgaAdmin, 'lga');
        $this->placedUser(UserRole::SuperAgent, 'ward');
        $this->placedUser(UserRole::Agent, 'polling_unit');
        User::factory()->create([
            'role' => UserRole::Agent->value,
            'status' => 'active',
            'state_id' => $this->foreignState->id,
        ]);

        $chain = $this->actingAs($head)->getJson('/admin/hierarchy/chain')->assertOk();
        $phones = collect($chain->json('reports'))->pluck('phone')->all();
        $this->assertContains('08030000000', $phones);

        $tree = $this->actingAs($head)->getJson('/admin/hierarchy/tree')->assertOk();
        $this->assertSame([$this->homeState->id], collect($tree->json('states'))->pluck('id')->all());
        $this->assertSame([$this->homeLga->id], collect($tree->json('lgas'))->pluck('id')->all());
        $this->assertSame([$this->homeWard->id], collect($tree->json('wards'))->pluck('id')->all());
    }

    public function test_unplaced_non_national_user_gets_empty_tree_and_directory_forbidden(): void
    {
        $viewer = $this->placedUser(UserRole::Viewer, 'none');
        $this->placedUser(UserRole::StateAdmin, 'state');

        $tree = $this->actingAs($viewer)->getJson('/admin/hierarchy/tree')->assertOk();
        $this->assertSame([], $tree->json('states'));
        $this->assertSame([], $tree->json('lgas'));
        $this->assertSame([], $tree->json('wards'));

        $this->actingAs($viewer)
            ->getJson('/admin/hierarchy/directory?ward_id='.$this->homeWard->id)
            ->assertForbidden();

        $this->actingAs($viewer)
            ->getJson('/admin/ec8/forms?type=EC8A')
            ->assertOk()
            ->assertJsonPath('data', [])
            ->assertJsonPath('can_manage', false);
    }

    public function test_agent_cannot_open_foreign_ward_directory(): void
    {
        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');

        $this->actingAs($agent)
            ->getJson('/admin/hierarchy/directory?ward_id='.$this->foreignWard->id)
            ->assertForbidden();

        $this->actingAs($agent)
            ->getJson('/admin/hierarchy/directory?ward_id='.$this->homeWard->id)
            ->assertOk()
            ->assertJsonPath('polling_units.0.id', $this->homeUnit->id);
    }

    public function test_enrollment_geography_feed_is_separate_from_geography_page(): void
    {
        $admin = $this->placedUser(UserRole::Admin, 'none');

        $this->actingAs($admin)
            ->getJson('/admin/enrollment/geography?level=polling_units&parent_id='.$this->homeWard->id)
            ->assertOk()
            ->assertJsonPath('data.0.id', $this->homeUnit->id);

        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');
        $this->actingAs($agent)
            ->getJson('/admin/enrollment/geography?level=polling_units&parent_id='.$this->homeWard->id)
            ->assertForbidden();
    }

    public function test_geography_page_props_are_scoped_to_the_users_area(): void
    {
        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');

        $this->actingAs($agent)->get('/admin/geography')->assertInertia(fn (Assert $page) => $page
            ->component('admin/geography')
            ->has('states', 1)
            ->where('states.0.id', $this->homeState->id)
            ->has('lgas.data', 1)
            ->where('lgas.data.0.id', $this->homeLga->id)
        );
    }

    public function test_delegated_team_manager_can_use_enrollment_geography_feed(): void
    {
        $head = $this->placedUser(UserRole::StateAdmin, 'state');
        $head->permissions()->create([
            'permission' => Permission::TeamView->value,
            'granted' => true,
        ]);
        $head->forgetPermissionCache();

        $this->actingAs($head)
            ->getJson('/admin/enrollment/geography?level=wards&parent_id='.$this->homeLga->id)
            ->assertOk()
            ->assertJsonPath('data.0.id', $this->homeWard->id);
    }

    public function test_ward_head_sees_agent_contacts_but_not_peers_or_superiors(): void
    {
        $wardHead = $this->placedUser(UserRole::SuperAgent, 'ward');
        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');
        $peerWardHead = $this->placedUser(UserRole::SuperAgent, 'ward');
        $lgaHead = $this->placedUser(UserRole::LgaAdmin, 'lga');

        $chain = $this->actingAs($wardHead)->getJson('/admin/hierarchy/chain')->assertOk();
        $reports = collect($chain->json('reports'))->keyBy('id');

        $this->assertSame('08030000000', $reports[$agent->id]['phone']);
        $this->assertNotNull($reports[$agent->id]['email']);
        $this->assertNull($reports[$peerWardHead->id]['phone']);
        $this->assertArrayNotHasKey($lgaHead->id, $reports->all());

        $this->assertNull($chain->json('head.phone'));
    }

    public function test_lga_head_sees_only_strictly_beneath_in_own_lga(): void
    {
        $lgaHead = $this->placedUser(UserRole::LgaAdmin, 'lga');
        $stateHead = $this->placedUser(UserRole::StateAdmin, 'state');
        $peerLgaHead = User::factory()->create([
            'role' => UserRole::LgaAdmin->value,
            'state_id' => $this->homeState->id,
            'lga_id' => $this->homeLga->id,
        ]);
        $wardHead = $this->placedUser(UserRole::SuperAgent, 'ward');
        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');

        $otherLga = Lga::factory()->create(['state_id' => $this->homeState->id]);
        $otherWard = Ward::factory()->create(['lga_id' => $otherLga->id]);
        $otherUnit = PollingUnit::factory()->create(['ward_id' => $otherWard->id]);
        $agentInOtherLga = User::factory()->create([
            'role' => UserRole::Agent->value,
            'state_id' => $this->homeState->id,
            'lga_id' => $otherLga->id,
            'ward_id' => $otherWard->id,
            'polling_unit_id' => $otherUnit->id,
        ]);

        $scope = $lgaHead->hierarchy();

        $this->assertTrue($scope->canViewContactsOf($wardHead));
        $this->assertTrue($scope->canViewContactsOf($agent));
        $this->assertTrue($scope->canViewContactsOf($lgaHead));
        $this->assertFalse($scope->canViewContactsOf($stateHead));
        $this->assertFalse($scope->canViewContactsOf($peerLgaHead));
        $this->assertFalse($scope->canViewContactsOf($agentInOtherLga));
    }

    public function test_state_head_sees_only_strictly_beneath_in_own_state_and_resolves_partial_placement(): void
    {
        $stateHead = $this->placedUser(UserRole::StateAdmin, 'state');
        $peerStateHead = User::factory()->create([
            'role' => UserRole::StateAdmin->value,
            'state_id' => $this->homeState->id,
        ]);
        $lgaHead = $this->placedUser(UserRole::LgaAdmin, 'lga');
        $wardHead = $this->placedUser(UserRole::SuperAgent, 'ward');
        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');

        $foreignLgaHead = User::factory()->create([
            'role' => UserRole::LgaAdmin->value,
            'state_id' => $this->foreignState->id,
            'lga_id' => Lga::factory()->create(['state_id' => $this->foreignState->id])->id,
        ]);

        $unitOnlyAgent = User::factory()->create([
            'role' => UserRole::Agent->value,
            'polling_unit_id' => $this->homeUnit->id,
        ]);

        $scope = $stateHead->hierarchy();

        $this->assertTrue($scope->canViewContactsOf($lgaHead));
        $this->assertTrue($scope->canViewContactsOf($wardHead));
        $this->assertTrue($scope->canViewContactsOf($agent));
        $this->assertTrue($scope->canViewContactsOf($unitOnlyAgent));
        $this->assertFalse($scope->canViewContactsOf($peerStateHead));
        $this->assertFalse($scope->canViewContactsOf($foreignLgaHead));
        $this->assertFalse($scope->canViewContactsOf(User::factory()->create(['role' => UserRole::Admin->value])));
    }

    public function test_polling_unit_agent_sees_only_own_contact_and_national_roles_see_all(): void
    {
        $agent = $this->placedUser(UserRole::Agent, 'polling_unit');
        $peerAgent = User::factory()->create([
            'role' => UserRole::Agent->value,
            'status' => 'active',
            'state_id' => $this->homeState->id,
            'lga_id' => $this->homeLga->id,
            'ward_id' => $this->homeWard->id,
            'polling_unit_id' => $this->homeUnit->id,
            'phone' => '08039999999',
        ]);
        $wardHead = $this->placedUser(UserRole::SuperAgent, 'ward');
        $stateHead = $this->placedUser(UserRole::StateAdmin, 'state');

        $scope = $agent->hierarchy();

        $this->assertTrue($scope->canViewContactsOf($agent));
        $this->assertFalse($scope->canViewContactsOf($peerAgent));
        $this->assertFalse($scope->canViewContactsOf($wardHead));

        $analyst = $this->placedUser(UserRole::AnalystAdmin, 'none');

        $this->assertTrue($analyst->hierarchy()->canViewContactsOf($stateHead));
        $this->assertTrue($analyst->hierarchy()->canViewContactsOf($wardHead));
        $this->assertTrue($analyst->hierarchy()->canViewContactsOf($peerAgent));
    }
}
