<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            DataSourceSeeder::class,
            PartySeeder::class,
            GeographySeeder::class,
            GeographyCompletionSeeder::class,
            ElectionSeeder::class,
            Reits2027Seeder::class,
            SeedElectionGeography::class,
            DemoResultSeeder::class,
            BauchiGovernorshipScenarioSeeder::class,
            ContentSeeder::class,
            PermissionSeeder::class,
            UserSeeder::class,
            CollationSeeder::class,
            PollSeeder::class,
        ]);
    }
}
