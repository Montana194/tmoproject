<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Driver extends Model
{
    use HasFactory, SoftDeletes;
    protected $fillable = ['first_name', 'last_name', 'license_number', 'phone', 'address', 'date_of_birth', 'status'];
    protected function casts(): array { return ['date_of_birth' => 'date:Y-m-d']; }
    public function tickets(): HasMany { return $this->hasMany(Ticket::class); }
}
