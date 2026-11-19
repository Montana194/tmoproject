<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Filters\V1\TicketFilter;
use App\Http\Resources\V1\TicketResource;
use App\Models\Ticket;

class DriverTicketsController extends ApiController
{
    public function index(int $driver_id, TicketFilter $filters)
    {
        return TicketResource::collection(
            Ticket::where('driver_id', $driver_id)->filter($filters)->paginate(15)
        );
    }
}
