<?php

namespace App\Services;

use Illuminate\Contracts\Validation\Validator as ValidatorContract;
use Illuminate\Support\Facades\Validator;

class ClientRowValidator
{
    /**
     * @param  array{company_name?: mixed, email?: mixed, phone_number?: mixed}  $row
     */
    public function validate(array $row): ValidatorContract
    {
        return Validator::make($row, [
            'company_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone_number' => ['required', 'string', 'max:20', 'regex:/^[0-9+\-\s()]+$/'],
        ]);
    }
}
