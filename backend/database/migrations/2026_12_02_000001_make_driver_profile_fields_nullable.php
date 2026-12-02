<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('drivers', function (Blueprint $table) {
            $table->string('license_number', 50)->nullable()->change();
            $table->string('phone', 20)->nullable()->change();
            $table->string('address', 500)->nullable()->change();
            $table->date('date_of_birth')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('drivers', function (Blueprint $table) {
            $table->string('license_number', 50)->nullable(false)->change();
            $table->string('phone', 20)->nullable(false)->change();
            $table->string('address', 500)->nullable(false)->change();
            $table->date('date_of_birth')->nullable(false)->change();
        });
    }
};
