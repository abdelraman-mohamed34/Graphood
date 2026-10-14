import Sponsors from "./_components/sponsors";
import FAQ from "./_components/faq";
import Footer from "../../(main)/_components/footer/Footer";
import Hero from "../../(main)/_components/hero";
import HomeHeader from "./_components/home-header";
import AboutSection from "../../(main)/_components/about/about-section";
import HomeBottomBlur from "./_components/home-bottom-blur";
import Testimony from "./_components/testimony";
import AllSystems from "./_components/all-systems";
import AllSystemsLink from "./_components/all-systems-link";
import { Suspense } from "react";

import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/shared/_components/json-ld";
import type { Metadata } from "next";
import { absoluteUrl, isAppLocale, publicMetadata, SITE_NAME, SITE_URL } from "@/shared/lib/seo";
import Featured from "./_components/featured";


export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isAppLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "seo.home" });
  return publicMetadata({ locale, title: t("title"), description: t("description") });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = isAppLocale(rawLocale) ? rawLocale : "en";
  const t = await getTranslations({ locale, namespace: "seo.home" });

  return (
    <main className="min-h-screen">
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/images/branding/icon.png` },
        { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: absoluteUrl(locale), inLanguage: locale },
        { "@context": "https://schema.org", "@type": "SoftwareApplication", name: SITE_NAME, applicationCategory: "BusinessApplication", operatingSystem: "Web", description: t("description"), url: absoluteUrl(locale), offers: { "@type": "Offer", price: "0", priceCurrency: "EGP" } },
      ]} />
      <HomeHeader />
      <Hero />
      <AboutSection />
      <Featured />
      <Suspense fallback={<AllSystemsLink count={null} loading />}>
        <AllSystems />
      </Suspense>

      <FAQ />
      <Testimony />
      <Sponsors />

      <Footer />
      <HomeBottomBlur />
    </main>
  );
}
