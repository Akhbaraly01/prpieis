<?php

namespace Database\Seeders;

use App\Support\GeographyCaptureImporter;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class GeographyCompletionSeeder extends Seeder
{
    public function run(): void
    {
        $path = base_path('../data/reits-capture/normalized');

        if (! is_dir($path)) {
            // Fresh deployments (Docker/cloud) ship without the 50 MB capture
            // dataset; GeographySeeder has already created the base geography.
            // Skip gracefully instead of aborting the whole seed run.
            $this->command?->warn("Geography dataset not found at {$path}; skipping completion (base geography already seeded).");

            return;
        }

        // Idempotent on re-runs (the Docker entrypoint re-seeds on every
        // deploy): once the capture geography is in place, skip. On the
        // first run, import fresh so the partial base LGAs created by
        // GeographySeeder are replaced by the authoritative capture data
        // instead of colliding with its sequential ids.
        $chunked = filter_var(env('GEOGRAPHY_IMPORT_CHUNKED', false), FILTER_VALIDATE_BOOL);

        $alreadyImported = DB::table('polling_units')
            ->where('source_record_id', 'like', 'pu:%')
            ->exists();

        if ($alreadyImported && ! $chunked) {
            $this->command?->info('Geography capture already imported; skipping completion.');

            return;
        }

        $progress = $this->command !== null
            ? fn (string $message) => $this->command->line('  '.$message)
            : null;

        $importer = new GeographyCaptureImporter($path);
        $importer->import(fresh: true, dryRun: false, progress: $progress, chunked: $chunked);
    }
}
