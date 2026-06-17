import type { SVGAttributes } from 'react';

/**
 * Client Management System mark — a client record card with a contact glyph,
 * rendered as a single-color silhouette so it inherits `fill-current`.
 */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            {...props}
            viewBox="0 0 24 24"
            fill="currentColor"
            xmlns="http://www.w3.org/2000/svg"
        >
            <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M5 2.5h9.17a2 2 0 0 1 1.42.59l3.83 3.83a2 2 0 0 1 .58 1.41V19.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Zm7 3.25a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5ZM7.5 17.25c0-1.9 2.1-3 4.5-3s4.5 1.1 4.5 3v.5h-9v-.5Z"
            />
        </svg>
    );
}
