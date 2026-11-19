<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Filters\V1\UserFilter;
use App\Http\Requests\Api\V1\ReplaceUserRequest;
use App\Http\Requests\Api\V1\StoreUserRequest;
use App\Http\Requests\Api\V1\UpdateUserRequest;
use App\Http\Resources\V1\UserResource;
use App\Models\User;
use App\Policies\V1\UserPolicy;

class UserController extends ApiController
{
    protected string $policyClass = UserPolicy::class;

    public function index(UserFilter $filters)
    {
        return UserResource::collection(User::filter($filters)->paginate(15));
    }

    public function store(StoreUserRequest $request)
    {
        $this->isAble('store', User::class);

        $attributes = $request->mappedAttributes();
        $attributes['role'] = $attributes['role'] ?? 'officer';

        return new UserResource(User::create($attributes));
    }

    public function show(User $user)
    {
        return new UserResource($user);
    }

    public function update(UpdateUserRequest $request, User $user)
    {
        $this->isAble('update', $user);

        $user->update($request->mappedAttributes());

        return new UserResource($user->fresh());
    }

    public function replace(ReplaceUserRequest $request, User $user)
    {
        $this->isAble('replace', $user);

        $user->update($request->mappedAttributes());

        return new UserResource($user->fresh());
    }

    public function destroy(User $user)
    {
        $this->isAble('delete', $user);

        $user->delete();

        return $this->ok('User successfully deleted.');
    }
}
