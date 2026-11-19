<?php

namespace App\Policies\V1;

use App\Models\Ticket;
use App\Models\User;

class TicketPolicy
{
    public function store(User $user): bool
    {
        return in_array($user->role, ['admin', 'officer'], true);
    }

    public function update(User $user, Ticket $ticket): bool
    {
        return $user->role === 'admin' || $user->id === $ticket->officer_id;
    }

    public function replace(User $user, Ticket $ticket): bool
    {
        return $user->role === 'admin';
    }

    public function delete(User $user, Ticket $ticket): bool
    {
        return $user->role === 'admin' || $user->id === $ticket->officer_id;
    }
}
