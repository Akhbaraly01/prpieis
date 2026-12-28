<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('discrepancy_reports', function (Blueprint $table): void {
            $table->string('reported_by_phone', 32)->nullable()->after('reported_by_email');
            $table->string('reported_by_address', 255)->nullable()->after('reported_by_phone');
        });
    }

    public function down(): void
    {
        Schema::table('discrepancy_reports', function (Blueprint $table): void {
            $table->dropColumn(['reported_by_phone', 'reported_by_address']);
        });
    }
};
