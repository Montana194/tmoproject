<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DriverResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'type' => 'driver',
            'id' => $this->id,
            'attributes' => [
                'firstName' => $this->first_name,
                'lastName' => $this->last_name,
                'licenseNumber' => $this->license_number,
                'phone' => $this->phone,
                'address' => $this->address,
                'dateOfBirth' => $this->date_of_birth?->format('Y-m-d'),
                'status' => $this->status ?? 'approved',
                'createdAt' => $this->created_at,
                'updatedAt' => $this->updated_at,
            ],
            'links' => [
                'self' => route('v1.drivers.show', ['driver' => $this->id]),
            ],
        ];
    }
}
