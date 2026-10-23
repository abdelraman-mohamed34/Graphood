'use client';

import React, { useEffect, useState } from "react";
import Prism from "prismjs";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import "prismjs/components/prism-json";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-tsx";

import { cn } from "@/lib/utils";

interface CodeBlockProps {
    code: string;
    language?: string;
    className?: string;
}

export function CodeBlock({
    code,
    language = "json",
    className,
}: CodeBlockProps) {
    const [copied, setCopied] = useState(false);
    const t = useTranslations("DeveloperDocsPage");

    useEffect(() => {
        Prism.highlightAll();
    }, [code, language]);

    const handleCopy = async () => {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        toast.success(t("copySuccess"));
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div dir="ltr" className={cn("docs-code group relative min-w-0 max-w-full overflow-hidden rounded-sm border border-border bg-[#101214] p-1 text-zinc-100 transition-colors hover:border-primary/50", className)}>
            <button
                onClick={handleCopy}
                className="absolute end-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-sm border border-zinc-700 bg-zinc-900/90 text-zinc-300 opacity-0 transition-all hover:bg-zinc-800 hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
                aria-label="Copy code"
            >
                {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                    <Copy className="h-4 w-4" />
                )}
            </button>

            <pre className="!m-0 !max-w-full !bg-transparent !p-4 font-mono text-xs leading-relaxed text-zinc-100 sm:text-sm overflow-x-auto overscroll-x-contain [scrollbar-color:theme(colors.zinc.700)_transparent] [scrollbar-width:thin]">
                <code className={`language-${language} text-zinc-100`}>
                    {code.trim()}
                </code>
            </pre>
        </div>
    );
}
