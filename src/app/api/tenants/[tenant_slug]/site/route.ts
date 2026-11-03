import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getTenantSitePublishedPage } from "@/shared/lib/supabase/services/tenant-site.service";

/**
 * GET /api/tenants/[tenant_slug]/site
 * Public endpoint to fetch published site content for a tenant
 * Used by external systems to render published pages
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ tenant_slug: string }> }
) {
    try {
        const { tenant_slug } = await params;
        const searchParams = request.nextUrl.searchParams;
        const path = searchParams.get("path") || "/";

        // Validate path format
        if (path.length > 200 || !path.match(/^\/[a-z0-9/_-]*$/)) {
            return NextResponse.json(
                { error: "Invalid path format" },
                { status: 400 }
            );
        }

        // This is a public read endpoint for published storefront content.
        // The regular server client is subject to the tenant-membership RLS
        // policy, so unauthenticated storefront requests would always look
        // like a missing page. The service-role client is safe here because
        // the service only selects the requested, already-published page.
        const supabase = createAdminClient();
        const publishedPage = await getTenantSitePublishedPage(
            supabase,
            tenant_slug,
            path
        );

        if (!publishedPage) {
            return NextResponse.json(
                {
                    tenant: tenant_slug,
                    data: null,
                    publishedAt: null,
                    error: "Page not found or not published",
                },
                { status: 404 }
            );
        }

        return NextResponse.json({
            tenant: tenant_slug,
            data: publishedPage.content,
            publishedAt: publishedPage.publishedAt,
        }, {
            headers: {
                "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
            },
        });
    } catch (error) {
        console.error("Get published site error:", error);
        return NextResponse.json(
            { error: "Failed to fetch published site" },
            { status: 500 }
        );
    }
}
