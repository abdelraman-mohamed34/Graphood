"use client";

import Image from "next/image";
import { useState } from "react";
import { Layers } from "lucide-react";

export default function SystemPreview({ src, alt, compact = false, fallbackLabel }: { src: string | null; alt: string; compact?: boolean; fallbackLabel?: string }) {
    const [failed, setFailed] = useState(false);
    if (src && !failed) {
        return <Image src={src} alt={alt} fill sizes={compact ? "64px" : "(max-width: 1023px) 100vw, (max-width: 1440px) 65vw, 860px"} className="object-cover" onError={() => setFailed(true)} preload={!compact} />;
    }
    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_center,#303030,#191919)] p-3 text-muted-foreground">
            <Layers aria-hidden="true" className={compact ? "size-7" : "size-12"} strokeWidth={1} />
            {!compact && fallbackLabel && <p className="text-center text-sm">{fallbackLabel}</p>}
        </div>
    );
}
