<?php

namespace App\Policies\V1;

use App\Models\Driver;
use App\Models\User;
use App\Permissions\V1\Abilities;

class DriverPolicy
{
    public function store(User $user): bool
    {
        return $user->tokenCan(Abilities::CreateDriver);
    }

    public function update(User $user, Driver $driver): bool
    {
        return $user->tokenCan(Abilities::UpdateDriver);
    }

    public function approve(User $user, Driver $driver): bool
    {
        return $user->tokenCan(Abilities::ApproveDriver);
    }

    public function delete(User $user, Driver $driver): bool
    {
        return $user->tokenCan(Abilities::DeleteDriver);
    }
}
