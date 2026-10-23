import { useTranslations } from "next-intl";
import styles from "./sponsors.module.css";
import SponsorsHeading from "./sponsors-heading";
import SponsorsGrid from "./sponsors-grid";

const sponsorsList = [
    { name: "Zoom", className: styles.zoom },
    { name: "Brex", className: styles.brex },
    { name: "Zapier", className: styles.zapier },
    { name: "DoorDash", className: styles.doordash },
    { name: "Expensify", className: styles.expensify },
    { name: "Eventbrite", className: styles.eventbrite },
    { name: "Notion", className: styles.notion },
    { name: "Linear", className: styles.linear },
    { name: "Shopify", className: styles.shopify },
    { name: "Airtable", className: styles.airtable },
    { name: "Stripe", className: styles.stripe },
    { name: "Figma", className: styles.figma },
    { name: "Asana", className: styles.asana },
    { name: "Slack", className: styles.slack },
];

export default function Sponsors() {
    const t = useTranslations("home.landing.sponsors");

    return (
        <section className={`space-y-20 lg:py-24 py-16 px-5 ${styles.section}`} aria-label={t("eyebrow")}>
            <SponsorsHeading />
            <SponsorsGrid sponsors={sponsorsList} />
        </section>
    );
}
