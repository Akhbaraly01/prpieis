<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Map each 2027 election to the LGAs/wards it covers so placed field
     * agents are only shown elections relevant to their assignment.
     *
     * Populated from the public REITS geography capture
     * (data/reits-capture/normalized/lgas/e1*-s*.json) by SeedElectionGeography.
     */
    public function up(): void
    {
        Schema::create('election_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('election_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lga_id')->nullable()->constrained('lgas')->cascadeOnDelete();
            $table->foreignId('ward_id')->nullable()->constrained('wards')->cascadeOnDelete();
            $table->unique(['election_id', 'lga_id', 'ward_id']);
            $table->index(['election_id', 'lga_id']);
            $table->index('lga_id');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('election_units');
    }
};
