"use client";

import type { ReactNode } from "react";
import AnimatedCta from "@/shared/_components/animated-cta";

interface AboutCtaProps {
    href: string;
    children: ReactNode;
    outline?: boolean;
}

export default function AboutCta(props: AboutCtaProps) {
    return <AnimatedCta {...props} />;
}
