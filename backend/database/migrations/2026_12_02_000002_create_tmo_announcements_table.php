<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('tmo_announcements')) {
            Schema::create('tmo_announcements', function (Blueprint $table) {
                $table->id();
                $table->string('title', 180);
                $table->text('body');
                $table->string('category', 40)->default('Advisory');
                $table->boolean('is_pinned')->default(false);
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('published_at')->nullable();
                $table->timestamps();
            });

            DB::table('tmo_announcements')->insert([
                [
                    'title' => 'Strict Enforcement of No-Helmet & Proper Riding Attire Policy',
                    'body' => 'Bongabong TMO reminds all motorcycle riders and back-riders to wear an ICC/PS-certified helmet, closed-toe shoes, and proper riding attire at all times on municipal and national roads.',
                    'category' => 'Urgent',
                    'is_pinned' => true,
                    'created_by' => null,
                    'published_at' => now(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'title' => '5-Working-Day Citation Settlement at Municipal Cashier',
                    'body' => 'All unpaid traffic citation tickets must be settled within five (5) working days at the Bongabong Municipal Treasury / TMO Cashier Counter to avoid repeat-offense escalation or vehicle impoundment.',
                    'category' => 'Policy',
                    'is_pinned' => false,
                    'created_by' => null,
                    'published_at' => now()->subDay(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'title' => 'Check Your Driver’s License Expiration Date',
                    'body' => 'TrafficGuard sends automatic renewal alerts 1 month and 1 week before your license expires. Keep your license valid and bring your OR/CR whenever driving.',
                    'category' => 'Advisory',
                    'is_pinned' => false,
                    'created_by' => null,
                    'published_at' => now()->subDays(2),
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tmo_announcements');
    }
};
