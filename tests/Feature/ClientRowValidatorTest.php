<?php

use App\Services\ClientRowValidator;

it('passes a valid row', function () {
    $result = (new ClientRowValidator)->validate([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '1234567890',
    ]);

    expect($result->passes())->toBeTrue();
});

it('fails on invalid email', function () {
    $result = (new ClientRowValidator)->validate([
        'company_name' => 'Acme',
        'email' => 'not-an-email',
        'phone_number' => '1234567890',
    ]);

    expect($result->passes())->toBeFalse();
    expect($result->errors()->has('email'))->toBeTrue();
});

it('fails on missing company_name', function () {
    $result = (new ClientRowValidator)->validate([
        'company_name' => '',
        'email' => 'a@b.com',
        'phone_number' => '1234567890',
    ]);

    expect($result->passes())->toBeFalse();
    expect($result->errors()->has('company_name'))->toBeTrue();
});

it('fails on missing phone_number', function () {
    $result = (new ClientRowValidator)->validate([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '',
    ]);

    expect($result->passes())->toBeFalse();
    expect($result->errors()->has('phone_number'))->toBeTrue();
});

it('fails on phone_number with invalid characters', function () {
    $result = (new ClientRowValidator)->validate([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => 'abc123',
    ]);

    expect($result->passes())->toBeFalse();
    expect($result->errors()->has('phone_number'))->toBeTrue();
});

it('accepts phone numbers with common formatting characters', function () {
    $result = (new ClientRowValidator)->validate([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '+1 (555) 123-4567',
    ]);

    expect($result->passes())->toBeTrue();
});

it('fails when fields are missing entirely from the row', function () {
    $result = (new ClientRowValidator)->validate([]);

    expect($result->passes())->toBeFalse();
    expect($result->errors()->has('company_name'))->toBeTrue();
    expect($result->errors()->has('email'))->toBeTrue();
    expect($result->errors()->has('phone_number'))->toBeTrue();
});
