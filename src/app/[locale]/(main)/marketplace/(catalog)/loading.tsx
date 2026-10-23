import { getTranslations } from "next-intl/server";
import styles from "../_components/marketplace.module.css";

export default async function MarketplaceLoading() {
    const t = await getTranslations("marketplace");
    return (
        <main className={`${styles.page} min-h-screen bg-background`} aria-busy="true" aria-label={t("loading")}>
            <div aria-hidden="true" className="h-[50svh] border-b border-border bg-muted" />
            <div aria-hidden="true" className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-12">
                <div className="mb-10 h-12 w-96 max-w-full bg-muted" />
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }, (_, index) => (
                        <div key={index} className="aspect-[16/10] border border-border bg-muted" />
                    ))}
                </div>
            </div>
        </main>
    );
}
