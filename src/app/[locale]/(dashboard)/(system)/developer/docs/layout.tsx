import type { ReactNode } from "react";

import DocsSidebar from "./_components/docs-sidebar";
import MobileDocsNav from "./_components/mobile-docs-nav";

interface DeveloperLayoutProps {
    children: ReactNode;
}

export default function DocsLayout({
    children,
}: DeveloperLayoutProps) {
    return (
        <div className="docs-shell flex w-full min-w-0 max-w-full flex-col items-start overflow-x-clip bg-[#141414] text-[#e6e6e6] md:flex-row">
            <MobileDocsNav />
            <DocsSidebar />
            <main className="w-full min-w-0 max-w-full flex-1">
                <div className="docs-content mx-auto w-full min-w-0 max-w-none py-0">
                    {children}
                </div>
            </main>
        </div>
    );
}
