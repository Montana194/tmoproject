<?php

namespace App\Policies\V1;

use App\Models\Driver;
use App\Models\User;

class DriverPolicy
{
    public function store(User $user): bool
    {
        return $user->role === 'admin';
    }

    public function update(User $user, Driver $driver): bool
    {
        return $user->role === 'admin';
    }

    public function approve(User $user, Driver $driver): bool
    {
        return $user->role === 'admin';
    }

    public function delete(User $user, Driver $driver): bool
    {
        return $user->role === 'admin';
    }
}
