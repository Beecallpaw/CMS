/**
 * Minimal fetch wrapper for the first-party JSON API.
 *
 * Requests are authenticated by the session cookie (Sanctum stateful API), so
 * we send credentials and mirror the XSRF-TOKEN cookie back as a header for
 * mutating requests, exactly as Laravel's SPA CSRF protection expects.
 */

export class ApiError extends Error {
    constructor(
        public status: number,
        public body: { message?: string; errors?: Record<string, string[]> },
    ) {
        super(body.message ?? `Request failed with status ${status}`);
        this.name = 'ApiError';
    }

    /** First validation error for a field, if any. */
    error(field: string): string | undefined {
        return this.body.errors?.[field]?.[0];
    }
}

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function request<T>(
    method: string,
    url: string,
    body?: unknown,
): Promise<T> {
    const isForm = body instanceof FormData;

    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-XSRF-TOKEN': xsrfToken(),
            ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        },
        body: isForm
            ? body
            : body !== undefined
              ? JSON.stringify(body)
              : undefined,
    });

    if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));

        throw new ApiError(response.status, errorBody);
    }

    if (response.status === 204) {
        return null as T;
    }

    const text = await response.text();

    return (text ? JSON.parse(text) : null) as T;
}

export const api = {
    get: <T>(url: string) => request<T>('GET', url),
    post: <T>(url: string, body?: unknown) => request<T>('POST', url, body),
    put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body),
    delete: <T>(url: string, body?: unknown) => request<T>('DELETE', url, body),
};
