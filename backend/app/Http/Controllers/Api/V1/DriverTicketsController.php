<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Filters\V1\TicketFilter;
use App\Http\Requests\Api\V1\ReplaceTicketRequest;
use App\Http\Requests\Api\V1\StoreTicketRequest;
use App\Http\Requests\Api\V1\UpdateTicketRequest;
use App\Http\Resources\V1\TicketResource;
use App\Models\Driver;
use App\Models\Ticket;
use App\Policies\V1\TicketPolicy;
use Illuminate\Support\Str;

class DriverTicketsController extends ApiController
{
    protected string $policyClass = TicketPolicy::class;

    public function index(int $driver_id, TicketFilter $filters)
    {
        return TicketResource::collection(
            Ticket::where('driver_id', $driver_id)->filter($filters)->paginate(15)
        );
    }

    public function store(StoreTicketRequest $request, Driver $driver)
    {
        $this->isAble('store', Ticket::class);

        $attributes = $request->mappedAttributes();
        $attributes['driver_id'] = $driver->id;
        $attributes['officer_id'] = $attributes['officer_id'] ?? $request->user()->id;
        $attributes['ticket_number'] = 'TG-' . now()->format('Ymd') . '-' . strtoupper(Str::random(5));
        $attributes['status'] = $attributes['status'] ?? 'unpaid';
        $attributes['issued_at'] = now();

        return new TicketResource(Ticket::create($attributes));
    }

    public function update(UpdateTicketRequest $request, Driver $driver, Ticket $ticket)
    {
        $this->isAble('update', $ticket);

        if ($ticket->driver_id !== $driver->id) {
            return $this->error('Ticket does not belong to this driver.', 404);
        }

        $ticket->update($request->mappedAttributes());

        return new TicketResource($ticket->fresh());
    }

    public function replace(ReplaceTicketRequest $request, Driver $driver, Ticket $ticket)
    {
        $this->isAble('replace', $ticket);

        if ($ticket->driver_id !== $driver->id) {
            return $this->error('Ticket does not belong to this driver.', 404);
        }

        $attributes = $request->mappedAttributes();
        $attributes['driver_id'] = $driver->id;
        $ticket->update($attributes);

        return new TicketResource($ticket->fresh());
    }

    public function destroy(Driver $driver, Ticket $ticket)
    {
        $this->isAble('delete', $ticket);

        if ($ticket->driver_id !== $driver->id) {
            return $this->error('Ticket does not belong to this driver.', 404);
        }

        $ticket->delete();

        return $this->ok('Driver ticket successfully deleted.');
    }
}
