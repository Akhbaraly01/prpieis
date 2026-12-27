<?php

namespace Tests\Feature;

use App\Models\DiscrepancyReport;
use App\Models\Election;
use App\Models\Lga;
use App\Models\PollingUnit;
use App\Models\State;
use App\Models\User;
use App\Models\Ward;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GuestDiscrepancyReportTest extends TestCase
{
    use RefreshDatabase;

    private Election $election;

    private PollingUnit $pollingUnit;

    protected function setUp(): void
    {
        parent::setUp();

        $state = State::factory()->create();
        $lga = Lga::factory()->create(['state_id' => $state->id]);
        $ward = Ward::factory()->create(['lga_id' => $lga->id]);

        $this->election = Election::factory()->create();
        $this->pollingUnit = PollingUnit::factory()->create(['ward_id' => $ward->id]);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'election_id' => $this->election->id,
            'polling_unit_id' => $this->pollingUnit->id,
            'reported_by_name' => 'Adaeze Witness',
            'reported_by_email' => 'adaeze@example.test',
            'description' => 'The published ward figure does not match the EC8A sheet observed at this unit.',
        ], $overrides);
    }

    public function test_guest_can_view_the_report_form_without_an_account(): void
    {
        $this->get(route('discrepancies.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('discrepancy/create')
                ->where('user', null));
    }

    public function test_guest_can_submit_a_report_without_an_account(): void
    {
        $this->post(route('discrepancies.store'), $this->payload())
            ->assertRedirect(route('discrepancies.create'))
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('discrepancy_reports', [
            'election_id' => $this->election->id,
            'polling_unit_id' => $this->pollingUnit->id,
            'reported_by' => null,
            'reported_by_name' => 'Adaeze Witness',
            'reported_by_email' => 'adaeze@example.test',
            'status' => 'pending',
        ]);
    }

    public function test_guest_submission_requires_contact_details(): void
    {
        $this->post(route('discrepancies.store'), $this->payload([
            'reported_by_name' => '',
            'reported_by_email' => '',
        ]))
            ->assertSessionHasErrors(['reported_by_name', 'reported_by_email']);

        $this->assertSame(0, DiscrepancyReport::query()->count());
    }

    public function test_guest_cannot_view_the_report_list(): void
    {
        DiscrepancyReport::create([
            'election_id' => $this->election->id,
            'polling_unit_id' => $this->pollingUnit->id,
            'reported_by_name' => 'Adaeze Witness',
            'reported_by_email' => 'adaeze@example.test',
            'description' => 'A report that guests must not be able to browse.',
            'status' => 'pending',
        ]);

        $this->get(route('discrepancies.index'))->assertRedirect('/login');
    }

    public function test_signed_in_user_submission_still_redirects_to_the_report(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)
            ->post(route('discrepancies.store'), $this->payload())
            ->assertSessionHasNoErrors();

        $report = DiscrepancyReport::query()->firstOrFail();

        $this->assertSame($user->id, $report->reported_by);
        $response->assertRedirect(route('discrepancies.show', $report));
    }
}
