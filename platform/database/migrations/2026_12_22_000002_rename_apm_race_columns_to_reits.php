<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Rename any legacy apm_* race/district columns in existing databases to
 * the REITS prefix. Fresh databases already receive reits_* columns from
 * 2026_12_07_000022 + 2026_12_21_000001, so this migration is a no-op there.
 */
return new class extends Migration
{
    private array $renames = [
        'apm_race_id' => 'reits_race_id',
        'apm_senatorial_district_id' => 'reits_senatorial_district_id',
        'apm_federal_constituency_id' => 'reits_federal_constituency_id',
        'apm_state_constituency_id' => 'reits_state_constituency_id',
    ];

    public function up(): void
    {
        Schema::table('elections', function (Blueprint $table): void {
            foreach ($this->renames as $from => $to) {
                if (Schema::hasColumn('elections', $from) && ! Schema::hasColumn('elections', $to)) {
                    $table->renameColumn($from, $to);
                }
            }
        });
    }

    public function down(): void
    {
        Schema::table('elections', function (Blueprint $table): void {
            foreach ($this->renames as $from => $to) {
                if (Schema::hasColumn('elections', $to) && ! Schema::hasColumn('elections', $from)) {
                    $table->renameColumn($to, $from);
                }
            }
        });
    }
};
