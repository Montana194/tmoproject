<?php

namespace App\Http\Requests\Api\V1;

class ReplaceTicketRequest extends BaseTicketRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'data.attributes.violation' => ['required', 'string', 'max:255'],
            'data.attributes.location' => ['required', 'string', 'max:255'],
            'data.attributes.fineAmount' => ['required', 'numeric', 'min:0'],
            'data.attributes.status' => ['required', 'string', 'in:unpaid,paid,dismissed'],
            'data.attributes.remarks' => ['nullable', 'string', 'max:1000'],
            'data.relationships.driver.data.id' => ['required', 'integer', 'exists:drivers,id'],
            'data.relationships.officer.data.id' => ['required', 'integer', 'exists:users,id'],
        ];
    }
}
