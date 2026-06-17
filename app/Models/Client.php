<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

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

    /**
     * The raw hash is a fingerprint of the client's PII, so it never leaves the
     * server; the opaque `group` token is exposed instead.
     *
     * @var list<string>
     */
    protected $hidden = [
        'duplicate_hash',
    ];

    /**
     * @var list<string>
     */
    protected $appends = [
        'group',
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

    /**
     * Opaque, stable identifier for a record's duplicate group. Derived from the
     * hash with the app key (HMAC), so it can't be recomputed from the client's
     * PII the way the raw hash could. Null when the record isn't a duplicate.
     */
    public function getGroupAttribute(): ?string
    {
        if (! $this->is_duplicate || $this->duplicate_hash === null) {
            return null;
        }

        return substr(
            hash_hmac('sha256', $this->duplicate_hash, (string) config('app.key')),
            0,
            12,
        );
    }

    /**
     * Aggregate counts used by the dashboard and clients listing.
     *
     * @return array{total: int, duplicates: int, unique: int, groups: int}
     */
    public static function stats(): array
    {
        $duplicates = static::where('is_duplicate', true)->count();
        $total = static::count();

        return [
            'total' => $total,
            'duplicates' => $duplicates,
            'unique' => $total - $duplicates,
            // Number of distinct duplicate groups (hashes shared by >1 record).
            'groups' => static::where('is_duplicate', true)->distinct()->count('duplicate_hash'),
        ];
    }

    /**
     * Constrain a query to a duplicate filter: "duplicates", "unique", or all (default).
     */
    public function scopeFilter(Builder $query, ?string $filter): Builder
    {
        return match ($filter) {
            'duplicates' => $query->where('is_duplicate', true),
            'unique' => $query->where('is_duplicate', false),
            default => $query,
        };
    }

    /**
     * Constrain a query by a free-text search across company name, email, and phone.
     */
    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        $term = trim((string) $term);

        if ($term === '') {
            return $query;
        }

        return $query->where(function (Builder $query) use ($term) {
            $query->where('company_name', 'like', "%{$term}%")
                ->orWhere('email', 'like', "%{$term}%")
                ->orWhere('phone_number', 'like', "%{$term}%");
        });
    }
}
