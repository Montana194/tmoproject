<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SmsNotification extends Model
{
    protected $fillable = ['ticket_id', 'recipient', 'message', 'status'];
    public function ticket(): BelongsTo { return $this->belongsTo(Ticket::class); }
}
