"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

interface HeroVideoBackgroundProps {
    src: string;
    poster: string;
    overlay?: "dark" | "light";
    labels: { fallback: string; pause: string; play: string };
}

export default function HeroVideoBackground({ src, poster, labels, overlay = "dark" }: HeroVideoBackgroundProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [canLoadVideo, setCanLoadVideo] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [videoFailed, setVideoFailed] = useState(false);

    useEffect(() => {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
        const syncPreferences = () => setCanLoadVideo(!reducedMotion.matches && !connection?.saveData);
        syncPreferences();
        reducedMotion.addEventListener("change", syncPreferences);
        return () => reducedMotion.removeEventListener("change", syncPreferences);
    }, []);

    const togglePlayback = async () => {
        const video = videoRef.current;
        if (!video) return;
        if (!video.paused) { video.pause(); return; }
        try { await video.play(); } catch { setPlaying(false); }
    };

    return (
        <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: `url(${poster})` }}>
                {canLoadVideo && !videoFailed && (
                    <video ref={videoRef} src={src} poster={poster} autoPlay loop muted playsInline preload="metadata" tabIndex={-1} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => { setVideoFailed(true); setPlaying(false); }} className="h-full w-full object-cover">
                        {labels.fallback}
                    </video>
                )}
            </div>
            <div aria-hidden="true" className={overlay === "light"
                ? "pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-white/25 via-white/15 to-[#141414]/85"
                : "pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-black/65 via-black/55 to-[#141414]/95"} />
            {canLoadVideo && !videoFailed && (
                <button type="button" onClick={() => void togglePlayback()} aria-label={playing ? labels.pause : labels.play} className="absolute end-4 bottom-2 z-10 flex size-11 shrink-0 items-center justify-center border border-white/30 bg-black/30 text-neutral-300 hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:end-8 sm:bottom-3 lg:end-12">
                    {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
                </button>
            )}
        </>
    );
}
