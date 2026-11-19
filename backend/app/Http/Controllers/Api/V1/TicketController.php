<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Filters\V1\TicketFilter;
use App\Http\Resources\V1\TicketResource;
use App\Models\Ticket;

class TicketController extends ApiController
{
    public function index(TicketFilter $filters)
    {
        return TicketResource::collection(Ticket::filter($filters)->paginate(15));
    }

    public function show(Ticket $ticket)
    {
        if ($this->include('driver')) {
            $ticket->load('driver');
        }

        if ($this->include('officer')) {
            $ticket->load('officer');
        }

        return new TicketResource($ticket);
    }
}
