import styles from "./system-details.module.css";

export default function SystemDetailsSkeleton({ label }: { label: string }) {
    return (
        <main data-slot="system-details-skeleton" className={`${styles.page} mx-auto w-full max-w-[1440px] min-w-0 bg-background px-4 py-8 text-foreground sm:px-8 lg:px-12 lg:py-12`} aria-busy="true" aria-label={label}>
            <p role="status" className="sr-only">{label}</p>
            <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
                <div className="mb-8 border-b border-border pb-8 sm:mb-10 sm:pb-10">
                    <div className="mb-5 h-3 w-28 bg-muted" />
                    <div className="flex items-start gap-4 sm:items-center sm:gap-6">
                        <div className="size-16 shrink-0 border border-border bg-muted" />
                        <div className="min-w-0 flex-1 space-y-3">
                            <div className="h-10 w-3/4 bg-muted sm:h-14 sm:w-2/3" />
                            <div className="h-4 w-1/2 bg-muted sm:w-1/3" />
                        </div>
                    </div>
                    <div className="mt-6 max-w-3xl space-y-3">
                        <div className="h-4 w-full bg-muted" />
                        <div className="h-4 w-2/3 bg-muted" />
                    </div>
                </div>
                <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
                    <div className="contents min-w-0 lg:block lg:space-y-12">
                        <div className="order-1 aspect-[16/9] border border-border bg-muted" />
                        <div className="order-3 min-w-0 space-y-5 border-t border-border pt-8">
                            <div className="h-8 w-1/3 bg-muted" />
                            <div className="space-y-3">
                                <div className="h-4 w-full bg-muted" />
                                <div className="h-4 w-full bg-muted" />
                                <div className="h-4 w-3/4 bg-muted" />
                            </div>
                        </div>
                    </div>
                    <div className="order-2 min-w-0 border border-border bg-card p-5 sm:p-6">
                        <div className="h-3 w-24 bg-muted" />
                        <div className="mt-4 h-10 w-2/3 bg-muted" />
                        <div className="mt-2 h-4 w-20 bg-muted" />
                        <div className="mt-6 h-12 w-full border border-border bg-muted" />
                        <div className="mt-4 space-y-2">
                            <div className="h-3 w-full bg-muted" />
                            <div className="h-3 w-2/3 bg-muted" />
                        </div>
                        <div className="mt-6 border-t border-border">
                            <div className="space-y-3 border-b border-border py-5">
                                <div className="h-3 w-20 bg-muted" />
                                <div className="flex gap-2"><div className="h-8 w-24 bg-muted" /><div className="h-8 w-16 bg-muted" /></div>
                            </div>
                            <div className="flex justify-between gap-3 border-b border-border py-5"><div className="h-4 w-24 bg-muted" /><div className="h-4 w-16 bg-muted" /></div>
                            <div className="flex justify-between gap-3 pt-5"><div className="h-4 w-24 bg-muted" /><div className="h-4 w-20 bg-muted" /></div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
