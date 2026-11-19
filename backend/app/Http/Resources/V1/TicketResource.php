<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TicketResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'type' => 'ticket',
            'id' => $this->id,
            'attributes' => [
                'ticketNumber' => $this->ticket_number,
                'violation' => $this->violation,
                'location' => $this->location,
                'fineAmount' => (float) $this->fine_amount,
                'status' => $this->status,
                'remarks' => $this->remarks,
                'issuedAt' => $this->issued_at,
                'createdAt' => $this->created_at,
                'updatedAt' => $this->updated_at,
            ],
            'relationships' => [
                'driver' => [
                    'data' => [
                        'type' => 'driver',
                        'id' => $this->driver_id,
                    ],
                ],
                'officer' => [
                    'data' => [
                        'type' => 'user',
                        'id' => $this->officer_id,
                    ],
                ],
            ],
            'links' => [
                'self' => route('v1.tickets.show', ['ticket' => $this->id]),
            ],
        ];
    }
}
