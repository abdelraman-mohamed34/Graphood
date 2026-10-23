import type { ReactNode } from "react";
import Navbar from "@/app/[locale]/(main)/_components/navbar";
import { Dir } from "@/shared/_components/dir";
import { SystemNavigationProvider } from "@/shared/_components/system-navigation-provider";

export default function DeveloperLayout({ children }: { children: ReactNode }) {
    return (
        <SystemNavigationProvider>
            <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-[#141414] antialiased">
                <div className="sticky top-0 z-50 w-full min-w-0 border-b border-[#383838] bg-[#141414] shadow-none">
                    <Navbar />
                    <Dir />
                </div>

                <main className="flex w-full min-w-0 flex-1 bg-[#141414] text-[#e6e6e6]">
                    {children}
                </main>
            </div>
        </SystemNavigationProvider>
    );
}
