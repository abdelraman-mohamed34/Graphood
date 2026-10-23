import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "@/shared/lib/seo";
import SmoothScroll from "@/shared/_components/smooth-scroll";
import BottomBlur from "@/shared/_components/bottom-blur";

import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";

import "@fontsource/roboto-mono/400.css";
import "@fontsource/roboto-mono/500.css";
import "@fontsource/roboto-mono/700.css";

import "@fontsource/cairo/400.css";
import "@fontsource/cairo/600.css";
import "@fontsource/cairo/700.css";

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
    description: "A modular marketplace and multi-system SaaS platform.",
    applicationName: SITE_NAME,
    manifest: "/manifest.webmanifest",
    icons: {
        icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/images/branding/icon.png", type: "image/png" }],
        apple: [{ url: "/images/branding/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: { siteName: SITE_NAME, type: "website", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: "cover",
    themeColor: "#0d0407",
    colorScheme: "dark light",
};

export default async function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const requestHeaders = await headers();
    const locale = requestHeaders.get("x-graphood-locale") === "ar" ? "ar" : "en";
    const pathname = requestHeaders.get("x-graphood-pathname") ?? "";
    const isHomeRoute = pathname === "/";
    return (
        <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} suppressHydrationWarning>
            <head>
                <link rel="preconnect" href="https://fvmfqtplyzfxuhiqgklm.supabase.co" crossOrigin="anonymous" />
                <link rel="dns-prefetch" href="https://fvmfqtplyzfxuhiqgklm.supabase.co" />
                <link rel="preload" href="/images/branding/icon.png" as="image" type="image/png" />
            </head>
            <body className="antialiased font-sans">
                <SmoothScroll />
                {children}
                {isHomeRoute && (
                    <BottomBlur className="fixed inset-x-0 bottom-0 z-40 hidden h-[clamp(120px,22svh,220px)] lg:block" />
                )}
            </body>
        </html>
    );
}
