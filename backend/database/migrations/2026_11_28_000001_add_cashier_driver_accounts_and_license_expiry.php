<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'driver_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->foreignId('driver_id')->nullable()->after('role')->constrained('drivers')->nullOnDelete();
            });
        }

        Schema::table('drivers', function (Blueprint $table) {
            if (!Schema::hasColumn('drivers', 'license_expiry_date')) {
                $table->date('license_expiry_date')->nullable()->after('date_of_birth');
            }
            if (!Schema::hasColumn('drivers', 'expiry_notified_1m_at')) {
                $table->timestamp('expiry_notified_1m_at')->nullable()->after('license_expiry_date');
            }
            if (!Schema::hasColumn('drivers', 'expiry_notified_1w_at')) {
                $table->timestamp('expiry_notified_1w_at')->nullable()->after('expiry_notified_1m_at');
            }
        });

        Schema::table('tickets', function (Blueprint $table) {
            if (!Schema::hasColumn('tickets', 'paid_at')) {
                $table->timestamp('paid_at')->nullable()->after('issued_at');
            }
            if (!Schema::hasColumn('tickets', 'processed_by')) {
                $table->foreignId('processed_by')->nullable()->after('paid_at')->constrained('users')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            if (Schema::hasColumn('tickets', 'processed_by')) {
                $table->dropConstrainedForeignId('processed_by');
            }
            if (Schema::hasColumn('tickets', 'paid_at')) {
                $table->dropColumn('paid_at');
            }
        });

        Schema::table('drivers', function (Blueprint $table) {
            foreach (['expiry_notified_1w_at', 'expiry_notified_1m_at', 'license_expiry_date'] as $col) {
                if (Schema::hasColumn('drivers', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        if (Schema::hasColumn('users', 'driver_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropConstrainedForeignId('driver_id');
            });
        }
    }
};
