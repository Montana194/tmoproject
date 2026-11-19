<?php

namespace App\Http\Filters\V1;

class TicketFilter extends QueryFilter
{
    protected array $sortable = [
        'violation',
        'status',
        'location',
        'fineAmount' => 'fine_amount',
        'issuedAt' => 'issued_at',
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

    public function violation(string $value)
    {
        $likeStr = str_replace('*', '%', $value);
        return $this->builder->where('violation', 'like', $likeStr);
    }

    public function location(string $value)
    {
        $likeStr = str_replace('*', '%', $value);
        return $this->builder->where('location', 'like', $likeStr);
    }

    public function createdAt(string $value)
    {
        $dates = explode(',', $value);
        if (count($dates) > 1) {
            return $this->builder->whereBetween('created_at', $dates);
        }
        return $this->builder->whereDate('created_at', $value);
    }
}
