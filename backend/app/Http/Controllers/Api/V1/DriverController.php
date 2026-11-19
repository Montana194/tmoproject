<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Filters\V1\DriverFilter;
use App\Http\Resources\V1\DriverResource;
use App\Models\Driver;

class DriverController extends ApiController
{
    public function index(DriverFilter $filters)
    {
        return DriverResource::collection(Driver::filter($filters)->paginate(15));
    }

    public function show(Driver $driver)
    {
        if ($this->include('tickets')) {
            $driver->load('tickets');
        }

        return new DriverResource($driver);
    }
}
