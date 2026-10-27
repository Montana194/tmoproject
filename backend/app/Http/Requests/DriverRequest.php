<?php
namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DriverRequest extends FormRequest
{
    public function authorize(): bool { return $this->user()?->role === 'admin' || ($this->user()?->role === 'officer' && ($this->is('api/mobile/drivers') || $this->is('api/officer/drivers')) && $this->isMethod('post')); }
    protected function prepareForValidation(): void
    {
        if (is_string($this->license_number)) {
            $this->merge(['license_number' => strtoupper(trim($this->license_number))]);
        }
    }
    public function rules(): array
    {
        return [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'license_number' => ['required', 'string', 'max:50', 'regex:/^[A-Z0-9-]+$/', Rule::unique('drivers')->ignore($this->route('driver'))],
            'phone' => ['required', 'string', 'regex:/^(09\d{9}|\+639\d{9})$/'],
            'address' => ['required', 'string', 'max:500'],
            'date_of_birth' => ['required', 'date_format:Y-m-d', 'before:today'],
        ];
    }
}
