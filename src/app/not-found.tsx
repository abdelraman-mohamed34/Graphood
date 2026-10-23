import { headers } from "next/headers";
import NotFoundScreen from "@/shared/_components/not-found-screen";

export default async function GlobalNotFound() {
    const requestHeaders = await headers();
    const locale = requestHeaders.get("x-graphood-locale") === "ar" ? "ar" : "en";
    return <NotFoundScreen locale={locale} />;
}
