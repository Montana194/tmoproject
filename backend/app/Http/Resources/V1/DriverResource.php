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
                'status' => $this->status ?? 'approved',
                'address' => $this->when(
                    !$request->routeIs(['v1.drivers.index']),
                    $this->address
                ),
                'dateOfBirth' => $this->when(
                    !$request->routeIs(['v1.drivers.index']),
                    $this->date_of_birth?->format('Y-m-d')
                ),
                'createdAt' => $this->created_at,
                'updatedAt' => $this->updated_at,
            ],
            'includes' => TicketResource::collection($this->whenLoaded('tickets')),
            'links' => [
                'self' => route('v1.drivers.show', ['driver' => $this->id]),
            ],
        ];
    }
}
