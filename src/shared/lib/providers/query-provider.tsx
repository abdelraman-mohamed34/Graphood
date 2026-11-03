"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createQueryClient } from "@/shared/lib/query";
import { createClient } from "@/shared/lib/supabase/client";

export function QueryProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [queryClient] = useState(
        createQueryClient
    );
    const [supabase] = useState(createClient);

    useEffect(() => {
        const { data: subscription } = supabase.auth.onAuthStateChange(() => {
            queryClient.clear();
        });

        return () => subscription.subscription.unsubscribe();
    }, [queryClient, supabase]);

    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}
