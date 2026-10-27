<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('offense_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained()->restrictOnDelete();
            $table->foreignId('violation_type_id')->constrained()->restrictOnDelete();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->unique(['ticket_id', 'violation_type_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('offense_records');
    }
};
