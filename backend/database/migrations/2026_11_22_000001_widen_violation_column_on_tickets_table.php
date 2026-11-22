<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::statement('ALTER TABLE tickets MODIFY violation VARCHAR(1000) NOT NULL');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE tickets MODIFY violation VARCHAR(255) NOT NULL');
    }
};
