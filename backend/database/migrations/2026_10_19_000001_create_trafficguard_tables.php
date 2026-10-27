<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('officer');
        });
        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->string('license_number', 50)->unique();
            $table->string('phone', 20);
            $table->string('address', 500);
            $table->date('date_of_birth');
            $table->timestamps();
            $table->softDeletes();
            $table->index(['last_name', 'first_name']);
        });
        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_number')->unique();
            $table->foreignId('driver_id')->constrained()->restrictOnDelete();
            $table->foreignId('officer_id')->constrained('users')->restrictOnDelete();
            $table->string('violation');
            $table->string('location');
            $table->decimal('fine_amount', 10, 2)->default(0);
            $table->string('status')->default('unpaid');
            $table->timestamp('issued_at');
            $table->timestamps();
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('tickets');
        Schema::dropIfExists('drivers');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('role'));
    }
};
