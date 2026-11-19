<?php

namespace App\Policies\V1;

use App\Models\User;
use App\Permissions\V1\Abilities;

class UserPolicy
{
    public function store(User $user): bool
    {
        return $user->tokenCan(Abilities::CreateUser);
    }

    public function update(User $user, User $target): bool
    {
        return $user->tokenCan(Abilities::UpdateUser);
    }

    public function replace(User $user, User $target): bool
    {
        return $user->tokenCan(Abilities::ReplaceUser);
    }

    public function delete(User $user, User $target): bool
    {
        return $user->tokenCan(Abilities::DeleteUser) && $user->id !== $target->id;
    }
}
