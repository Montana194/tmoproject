<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\V1\DriverResource;
use App\Models\Driver;

class DriverController extends ApiController
{
    public function index()
    {
        $query = Driver::query();

        if ($this->include('tickets')) {
            $query->with('tickets');
        }

        return DriverResource::collection($query->paginate(15));
    }

    public function show(Driver $driver)
    {
        if ($this->include('tickets')) {
            $driver->load('tickets');
        }

        return new DriverResource($driver);
    }
}
