<?php

namespace App\Http\Filters\V1;

class UserFilter extends QueryFilter
{
    public function role(string $value)
    {
        return $this->builder->whereIn('role', explode(',', $value));
    }

    public function name(string $value)
    {
        $likeStr = str_replace('*', '%', $value);
        return $this->builder->where('name', 'like', $likeStr);
    }

    public function email(string $value)
    {
        $likeStr = str_replace('*', '%', $value);
        return $this->builder->where('email', 'like', $likeStr);
    }
}
