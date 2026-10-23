"use client";

import { Link } from "@/i18n/navigation";

export default function NavbarLogo() {
    return (
        <Link
            href="/"
            className="shrink-0 text-2xl font-medium leading-none tracking-[-0.06em] text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            aria-label="Graphood"
        >
            <bdi dir="ltr" className="font-sans">Graphood</bdi>
        </Link>
    );
}
