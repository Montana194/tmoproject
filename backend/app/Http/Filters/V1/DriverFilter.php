<?php

namespace App\Http\Filters\V1;

class DriverFilter extends QueryFilter
{
    protected array $sortable = [
        'firstName' => 'first_name',
        'lastName' => 'last_name',
        'licenseNumber' => 'license_number',
        'status',
        'createdAt' => 'created_at',
        'updatedAt' => 'updated_at',
    ];
    public function include(string $value)
    {
        return $this->builder->with(explode(',', $value));
    }

    public function status(string $value)
    {
        return $this->builder->whereIn('status', explode(',', $value));
    }

    public function licenseNumber(string $value)
    {
        $likeStr = str_replace('*', '%', $value);
        return $this->builder->where('license_number', 'like', $likeStr);
    }

    public function lastName(string $value)
    {
        $likeStr = str_replace('*', '%', $value);
        return $this->builder->where('last_name', 'like', $likeStr);
    }
}
