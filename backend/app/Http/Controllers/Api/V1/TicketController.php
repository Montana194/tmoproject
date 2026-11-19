<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Filters\V1\TicketFilter;
use App\Http\Requests\Api\V1\ReplaceTicketRequest;
use App\Http\Requests\Api\V1\StoreTicketRequest;
use App\Http\Requests\Api\V1\UpdateTicketRequest;
use App\Http\Resources\V1\TicketResource;
use App\Models\Ticket;
use App\Policies\V1\TicketPolicy;
use Illuminate\Support\Str;

class TicketController extends ApiController
{
    protected string $policyClass = TicketPolicy::class;

    public function index(TicketFilter $filters)
    {
        return TicketResource::collection(Ticket::filter($filters)->paginate(15));
    }

    public function store(StoreTicketRequest $request)
    {
        $this->isAble('store', Ticket::class);

        $attributes = $request->mappedAttributes();
        $attributes['officer_id'] = $attributes['officer_id'] ?? $request->user()->id;
        $attributes['ticket_number'] = 'TG-' . now()->format('Ymd') . '-' . strtoupper(Str::random(5));
        $attributes['status'] = $attributes['status'] ?? 'unpaid';
        $attributes['issued_at'] = now();

        return new TicketResource(Ticket::create($attributes));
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

    public function update(UpdateTicketRequest $request, Ticket $ticket)
    {
        $this->isAble('update', $ticket);

        $ticket->update($request->mappedAttributes());

        return new TicketResource($ticket->fresh());
    }

    public function replace(ReplaceTicketRequest $request, Ticket $ticket)
    {
        $this->isAble('replace', $ticket);

        $ticket->update($request->mappedAttributes());

        return new TicketResource($ticket->fresh());
    }

    public function destroy(Ticket $ticket)
    {
        $this->isAble('delete', $ticket);

        $ticket->delete();

        return $this->ok('Ticket successfully deleted.');
    }
}
