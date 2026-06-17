/**
 * Deterministic color for a duplicate group, derived from its hash so the same
 * group always renders the same swatch across rows and the group dialog.
 *
 * Classes are listed in full (not interpolated) so Tailwind keeps them.
 */
const PALETTE = [
    'bg-rose-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-lime-500',
    'bg-emerald-500',
    'bg-teal-500',
    'bg-cyan-500',
    'bg-blue-500',
    'bg-violet-500',
    'bg-fuchsia-500',
] as const;

export function groupColor(hash: string): string {
    let value = 0;

    for (let i = 0; i < 8 && i < hash.length; i++) {
        value = (value * 31 + hash.charCodeAt(i)) >>> 0;
    }

    return PALETTE[value % PALETTE.length];
}
