<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\V1\TicketResource;
use App\Models\Ticket;

class TicketController extends ApiController
{
    public function index()
    {
        $query = Ticket::query();

        if ($this->include('driver')) {
            $query->with('driver');
        }

        if ($this->include('officer')) {
            $query->with('officer');
        }

        return TicketResource::collection($query->paginate(15));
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
