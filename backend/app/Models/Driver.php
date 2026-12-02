<?php
namespace App\Models;

use App\Http\Filters\V1\QueryFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Driver extends Model
{
    use HasFactory, SoftDeletes;
    protected $fillable = [
        'first_name', 'last_name', 'license_number', 'phone', 'address',
        'date_of_birth', 'license_expiry_date', 'expiry_notified_1m_at', 'expiry_notified_1w_at', 'status',
    ];
    protected function casts(): array
    {
        return [
            'date_of_birth' => 'date:Y-m-d',
            'license_expiry_date' => 'date:Y-m-d',
            'expiry_notified_1m_at' => 'datetime',
            'expiry_notified_1w_at' => 'datetime',
        ];
    }
    public function user(): \Illuminate\Database\Eloquent\Relations\HasOne { return $this->hasOne(User::class); }
    public function tickets(): HasMany { return $this->hasMany(Ticket::class); }
    public function scopeFilter(Builder $builder, QueryFilter $filters): Builder { return $filters->apply($builder); }
}
