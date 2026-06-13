<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Client extends Model
{
    use HasFactory;
    
    protected $fillable = [
        'company_name',
        'email',
        'phone_number',
        'duplicate_hash',
        'is_duplicate',
    ];
 
    protected $casts = [
        'is_duplicate' => 'boolean',
    ];
 
    protected static function booted(): void
    {
        static::saving(function (Client $client) {
            $client->duplicate_hash = static::computeHash(
                $client->company_name,
                $client->email,
                $client->phone_number,
            );
        });
    }
 
    public static function computeHash(string $companyName, string $email, string $phoneNumber): string
    {
        return hash('sha256', implode('|', [
            strtolower(trim($companyName)),
            strtolower(trim($email)),
            trim($phoneNumber),
        ]));
    }
}
