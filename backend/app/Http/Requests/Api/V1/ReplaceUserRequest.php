<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Validation\Rule;

class ReplaceUserRequest extends BaseUserRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'data.attributes.name' => ['required', 'string', 'max:255'],
            'data.attributes.email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($this->route('user'))],
            'data.attributes.password' => ['required', 'string', 'min:8'],
            'data.attributes.role' => ['required', 'string', 'in:admin,officer'],
        ];
    }
}
