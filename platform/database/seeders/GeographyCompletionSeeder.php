<?php

namespace Database\Seeders;

use App\Support\GeographyCaptureImporter;
use Illuminate\Database\Seeder;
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

        $importer = new GeographyCaptureImporter($path);
        $importer->import(fresh: false, dryRun: false);
    }
}
