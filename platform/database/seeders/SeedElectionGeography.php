<?php

namespace Database\Seeders;

use App\Enums\ElectionType;
use App\Models\Election;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Maps 2027 elections to the LGAs they cover, using the public REITS
 * geography capture (data/reits-capture/lgas/e1*-s*.json plus
 * data/reits-capture/normalized/state-map.json).
 * Capture LGA names are matched to local LGA names within each state, and
 * capture race ids are matched to local elections via reits_race_id.
 *
 * Cloud deployments (Render) ship without the capture dataset and skip
 * gracefully; district relevance then falls back to state-level matching.
 */
class SeedElectionGeography extends Seeder
{
    private const CAPTURE_ROOT = '../data/reits-capture';

    private const FILES = [
        ElectionType::Senatorial->value => 'e13-senatorial-s%s.json',
        ElectionType::HouseOfRepresentatives->value => 'e13-hor-s%s.json',
        ElectionType::StateAssembly->value => 'e14-assembly-s%s.json',
    ];

    public function run(): void
    {
        $root = base_path(self::CAPTURE_ROOT);
        $normalized = "{$root}/normalized";

        if (! is_dir($root)) {
            $this->command?->warn("Geography capture dataset not found at {$root}; skipping election geography mapping.");

            return;
        }

        $stateMap = json_decode((string) file_get_contents("{$normalized}/state-map.json"), true, 512, JSON_THROW_ON_ERROR);
        $dbStates = DB::table('states')->get(['id', 'name', 'code']);
        $dbStatesByCode = $dbStates->keyBy(fn ($s) => strtoupper((string) $s->code));
        $dbStatesByName = $dbStates->keyBy(fn ($s) => self::normalize($s->name));

        $dbLgas = DB::table('lgas')->get(['id', 'state_id', 'name']);
        $dbElections = Election::whereNotNull('reits_race_id')->get()->keyBy('reits_race_id');

        $stateIdByCapture = [];
        foreach ($stateMap as $state) {
            $db = $dbStatesByCode[strtoupper($state['state_code'])] ?? null;
            if (! $db) {
                $db = $dbStatesByName[self::normalize($state['state_name'])] ?? null;
            }
            if ($db) {
                $stateIdByCapture[(int) $state['reits_state_id']] = (int) $db->id;
            }
        }

        $lgaByStateName = [];
        foreach ($dbLgas as $lga) {
            $lgaByStateName[(int) $lga->state_id][self::normalize($lga->name)] = (int) $lga->id;
        }

        $rows = [];
        $unmatched = 0;
        $unmatchedStates = [];

        foreach (self::FILES as $type => $pattern) {
            foreach (array_keys($stateIdByCapture) as $captureStateId) {
                $file = "{$root}/lgas/" . sprintf($pattern, $captureStateId);
                if (! is_file($file)) {
                    continue;
                }

                $data = json_decode((string) file_get_contents($file), true, 512, JSON_THROW_ON_ERROR)['data'] ?? [];
                $stateId = $stateIdByCapture[$captureStateId];
                $byName = $lgaByStateName[$stateId] ?? [];

                foreach ($data as $row) {
                    $election = $dbElections[(int) $row['race_id']] ?? null;
                    if (! $election) {
                        $unmatched++;
                        continue;
                    }

                    $lgaId = $byName[self::normalize($row['lga_name'])] ?? null;
                    if (! $lgaId) {
                        $unmatched++;
                        continue;
                    }

                    $rows[] = [
                        'election_id' => $election->id,
                        'lga_id' => $lgaId,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }
        }

        // Any capture state with no local match is reported so the operator
        // can verify district relevance still falls back to state-level.
        foreach ($stateMap as $state) {
            if (! isset($stateIdByCapture[(int) $state['reits_state_id']])) {
                $unmatchedStates[] = $state['state_name'].' ('.$state['state_code'].')';
            }
        }

        DB::table('election_units')->truncate();

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('election_units')->insert($chunk);
        }

        $message = sprintf(
            'Election geography mapped: %d election-unit rows (%d capture entries unmatched).',
            count($rows),
            $unmatched,
        );
        if ($unmatchedStates !== []) {
            $message .= ' States not mapped: '.implode(', ', $unmatchedStates).'.';
        }

        $this->command?->info($message);
    }

    private static function normalize(string $name): string
    {
        return preg_replace('/[^a-z0-9]/', '', strtolower($name));
    }
}
