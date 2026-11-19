<?php

namespace App\Policies\V1;

use App\Models\User;

class UserPolicy
{
    public function store(User $user): bool
    {
        return $user->role === 'admin';
    }

    public function update(User $user, User $target): bool
    {
        return $user->role === 'admin';
    }

    public function replace(User $user, User $target): bool
    {
        return $user->role === 'admin';
    }

    public function delete(User $user, User $target): bool
    {
        return $user->role === 'admin' && $user->id !== $target->id;
    }
}
