<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class BaseTicketRequest extends FormRequest
{
    public function mappedAttributes(array $otherAttributes = []): array
    {
        $attributeMap = array_merge([
            'data.attributes.violation' => 'violation',
            'data.attributes.location' => 'location',
            'data.attributes.fineAmount' => 'fine_amount',
            'data.attributes.status' => 'status',
            'data.attributes.remarks' => 'remarks',
            'data.relationships.driver.data.id' => 'driver_id',
            'data.relationships.officer.data.id' => 'officer_id',
        ], $otherAttributes);

        $attributesToUpdate = [];
        foreach ($attributeMap as $key => $attribute) {
            if ($this->has($key)) {
                $attributesToUpdate[$attribute] = $this->input($key);
            }
        }

        return $attributesToUpdate;
    }

    public function messages(): array
    {
        return [
            'data.attributes.status' => 'The status value is invalid. Please use unpaid, paid, or dismissed.',
        ];
    }
}
