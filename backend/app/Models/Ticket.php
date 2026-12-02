<?php
namespace App\Models;

use App\Http\Filters\V1\QueryFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Ticket extends Model
{
    protected $fillable = [
        'ticket_number', 'driver_id', 'officer_id', 'violation', 'location',
        'fine_amount', 'status', 'issued_at', 'paid_at', 'processed_by', 'remarks', 'request_id',
    ];
    public function notification(): \Illuminate\Database\Eloquent\Relations\HasOne { return $this->hasOne(SmsNotification::class); }
    protected function casts(): array
    {
        return [
            'issued_at' => 'datetime',
            'paid_at' => 'datetime',
            'fine_amount' => 'decimal:2',
        ];
    }
    public function driver(): BelongsTo { return $this->belongsTo(Driver::class)->withTrashed(); }
    public function officer(): BelongsTo { return $this->belongsTo(User::class, 'officer_id'); }
    public function processor(): BelongsTo { return $this->belongsTo(User::class, 'processed_by'); }
    public function scopeFilter(Builder $builder, QueryFilter $filters): Builder { return $filters->apply($builder); }
}
