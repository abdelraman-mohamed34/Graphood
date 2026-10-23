'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

interface CodeTab {
    label: string;
    command: string;
    commandName: string;
    commandNameClassName?: string;
}

interface TabbedCodeBlockProps {
    tabs: readonly CodeTab[];
    className?: string;
}

export function TabbedCodeBlock({ tabs, className }: TabbedCodeBlockProps) {
    const [hasMounted, setHasMounted] = useState(false);
    const [activeTab, setActiveTab] = useState(0);
    const [copied, setCopied] = useState(false);
    const t = useTranslations("DeveloperDocsPage");
    const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const selectedTab = tabs[activeTab] ?? tabs[0];

    useEffect(() => {
        // This component is intentionally client-only to keep its interactive
        // tab tree out of the server HTML and initial hydration pass.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setHasMounted(true);
    }, []);

    if (!hasMounted || !selectedTab) return null;

    const handleCopy = async () => {
        await navigator.clipboard.writeText(selectedTab.command);
        setCopied(true);
        toast.success(t("copySuccess"));
        window.setTimeout(() => setCopied(false), 2000);
    };

    const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        let nextIndex = index;

        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        else return;

        event.preventDefault();
        setActiveTab(nextIndex);
        setCopied(false);
        tabRefs.current[nextIndex]?.focus();
    };

    return (
        <div
            dir="ltr"
            className={cn(
                "group min-w-0 max-w-full gap-0 overflow-hidden rounded-sm border border-[#383838] bg-[#181818] transition-colors hover:border-primary/60",
                className,
            )}
        >
            <div
                role="tablist"
                aria-label="Package manager"
                className="flex h-10 w-full items-center justify-start rounded-none border-b border-[#383838] bg-[#202020] p-0 px-1"
            >
                {tabs.map((tab, index) => {
                    const isActive = index === activeTab;

                    return (
                        <button
                            key={tab.label}
                            ref={(element) => { tabRefs.current[index] = element; }}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            tabIndex={isActive ? 0 : -1}
                            onClick={() => {
                                setActiveTab(index);
                                setCopied(false);
                            }}
                            onKeyDown={(event) => handleTabKeyDown(event, index)}
                            className={cn(
                                "h-10 min-w-16 flex-none rounded-none border-0 border-b-2 border-b-transparent bg-transparent px-4 text-xs font-medium tracking-wide text-[#9a9a9a] shadow-none after:hidden hover:text-white focus-visible:z-10",
                                isActive && "border-b-primary bg-[#181818] text-white",
                            )}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="relative p-1">
                <button
                    type="button"
                    onClick={handleCopy}
                    className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-sm border border-[#383838] bg-[#202020] text-[#b3b3b3] opacity-0 transition-all hover:bg-[#2a2a2a] hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
                    aria-label="Copy code"
                >
                    {copied ? (
                    <Check className="h-4 w-4 text-primary" />
                    ) : (
                        <Copy className="h-4 w-4" />
                    )}
                </button>

                <pre
                    role="tabpanel"
                    aria-live="polite"
                    className="!m-0 !max-w-full overflow-x-auto overscroll-x-contain !bg-transparent !p-4 pe-12 font-mono text-xs leading-relaxed text-[#e6e6e6] [scrollbar-color:#555_transparent] [scrollbar-width:thin] sm:text-sm"
                >
                    <code key={selectedTab.label} className="animate-in fade-in duration-150">
                        <span className={selectedTab.commandNameClassName}>
                            {selectedTab.commandName}
                        </span>
                        {selectedTab.command.slice(selectedTab.commandName.length)}
                    </code>
                </pre>
            </div>
        </div>
    );
}
