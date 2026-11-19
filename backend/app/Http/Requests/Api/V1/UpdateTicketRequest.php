<?php

namespace App\Http\Requests\Api\V1;

use App\Permissions\V1\Abilities;

class UpdateTicketRequest extends BaseTicketRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $rules = [
            'data.attributes.violation' => ['sometimes', 'string', 'max:255'],
            'data.attributes.location' => ['sometimes', 'string', 'max:255'],
            'data.attributes.fineAmount' => ['sometimes', 'numeric', 'min:0'],
            'data.attributes.status' => ['sometimes', 'string', 'in:unpaid,paid,dismissed'],
            'data.attributes.remarks' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'data.relationships.driver.data.id' => ['sometimes', 'integer', 'exists:drivers,id'],
            'data.relationships.officer.data.id' => ['prohibited'],
        ];

        if ($this->user()?->tokenCan(Abilities::UpdateTicket)) {
            $rules['data.relationships.officer.data.id'] = ['sometimes', 'integer', 'exists:users,id'];
        }

        return $rules;
    }
}
