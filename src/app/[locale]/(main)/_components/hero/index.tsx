"use client";

import { useTranslations } from "next-intl";

export default function Hero() {
    const t = useTranslations("home.landing.heroSection");

    return (
        <div className="relative isolate h-[180svh] w-full overflow-clip">
            <section
                className="sticky top-0 flex h-svh w-full items-center justify-center"
                aria-label={t("visual.label")}
            >
                <div className="absolute inset-0 w-full h-full overflow-hidden z-0">
                    <div className="absolute inset-0 z-10 flex items-center justify-center">
                        <span className="text-white text-5xl md:text-7xl font-bold tracking-tight pointer-events-none">
                            Graphood
                        </span>
                    </div>

                    <video
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                    >
                        <source src="https://videos.pexels.com/video-files/34798628/14753921_2560_1440_60fps.mp4" type="video/mp4" />
                        Your browser does not support the video tag.
                    </video>

                    <div className="absolute inset-0 bg-black/40 z-0" />
                </div>
            </section>
        </div>
    );
}

// https://framer.com/edit?framerSiteId=a12bb85a6e24bb5d6066d9a696d91700f466237f9413a58fe412d5c397d5286c&source=wearedaima.framer.website&features=%7B%22editorBarDisableFrameAncestorsSecurity%22%3Afalse%2C%22onPageLocalizationSupport%22%3Atrue%2C%22onPageMoveTool%22%3Atrue%2C%22onPageRichTextBlockSelection%22%3Atrue%7D&loadStart=1791849284885