<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->text('remarks')->nullable();
            $table->uuid('request_id')->nullable()->unique();
        });
        Schema::create('sms_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->unique()->constrained()->restrictOnDelete();
            $table->string('recipient', 20);
            $table->text('message');
            $table->string('status')->default('queued')->index();
            $table->timestamps();
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('sms_notifications');
        Schema::table('tickets', fn (Blueprint $table) => $table->dropColumn(['remarks', 'request_id']));
    }
};
