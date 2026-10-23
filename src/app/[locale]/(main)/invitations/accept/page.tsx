'use server'

import { redirect } from 'next/navigation'
import { createHash } from 'crypto'
import AcceptInvitationButton from './_components/AcceptInvitationButton'
import { getInvitationByToken } from '@/shared/lib/supabase/services/invitations/get-Invitation-by-token.service'
import { getWhatByFrom } from '@/shared/lib/supabase/services/get-what-by-from.service'
import RejectInvitationButton from './_components/RejectInvitationButton'
import { createAdminClient } from '@/shared/lib/supabase/admin'
import { getTranslations } from 'next-intl/server'

type PageProps = {
    params: Promise<{ locale: string }>
    searchParams: Promise<{ token?: string; tenant?: string }>
}

export default async function Page({ params, searchParams }: PageProps) {
    const { locale } = await params
    const { token, tenant } = await searchParams
    const supabase = await createAdminClient()
    const t = await getTranslations({ locale, namespace: 'invitations' })

    if (!token || !tenant) {
        console.error('Invitation Validation Error:', new Error('Invitation link is missing token or tenant identifier'))
        redirect(`/${locale}/not-found`)
    }

    const tokenHash = createHash('sha256')
        .update(token)
        .digest('hex')

    let invitation
    try {
        invitation = await getInvitationByToken(supabase, tokenHash)
    } catch (error) {
        console.error('Invitation Validation Error:', error)
        invitation = null
    }

    if (!invitation) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-background p-4">
                <div className="w-full max-w-md border border-destructive/40 bg-card p-6 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                        <span className="text-xl font-bold text-destructive">!</span>
                    </div>
                    <h1 className="mb-2 text-xl font-bold text-foreground">{t('invalidTitle')}</h1>
                    <p className="mb-6 text-sm text-muted-foreground">
                        {t('invalidDescription')}
                    </p>
                    <a href={`/${locale}`} className="inline-block w-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
                        {t('goHome')}
                    </a>
                </div>
            </div>
        )
    }

    let tenantRecord: { id: string; slug: string; name: string } | null = null
    let inviter: { first_name: string; last_name: string } | null = null
    try {
        tenantRecord = await getWhatByFrom<{ id: string; slug: string; name: string }>(supabase, 'id,slug,name', invitation.tenant_id, 'id', 'tenants')
        inviter = await getWhatByFrom<{ first_name: string; last_name: string }>(supabase, 'first_name,last_name', invitation.invited_by, 'id', 'profiles')
    } catch (error) {
        console.error('Invitation Validation Error:', error)
    }

    if (!tenantRecord || (tenant !== tenantRecord.id && tenant !== tenantRecord.slug)) {
        console.error('Invitation Validation Error:', new Error('Tenant identifier does not match invitation'))
        return <div className="flex min-h-screen items-center justify-center bg-background p-4"><div className="w-full max-w-md border border-destructive/40 bg-card p-6 text-center"><h1 className="mb-2 text-xl font-bold text-foreground">{t('invalidTitle')}</h1><p className="mb-6 text-sm text-muted-foreground">{t('invalidDescription')}</p><a href={`/${locale}`} className="inline-block w-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">{t('goHome')}</a></div></div>
    }
    const tenantSlug = tenantRecord.slug


    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <div className="w-full max-w-md border border-border bg-card p-6">
                <div className="text-center mb-6">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-sm bg-primary/10">
                        <span className="text-lg text-primary">✉️</span>
                    </div>
                    <h1 className="text-2xl font-bold text-foreground">{t('title')}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{t('subtitle')}</p>
                </div>

                <div className="mb-6 rounded-sm border border-border bg-muted p-4">
                    <p className="text-sm text-muted-foreground">
                        <span className="font-semibold text-foreground">{inviter?.first_name + ' ' + inviter?.last_name}</span> {t('invitedBy')}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                        <div>
                            <p className="text-base font-bold text-foreground">{tenantRecord.name}</p>
                            <p className="text-xs text-muted-foreground">{t('role')}: {invitation.role}</p>
                        </div>
                    </div>
                </div>

                <div className='space-y-3'>
                    <AcceptInvitationButton
                        token={token}
                        tenant={tenantSlug}
                        locale={locale}
                    />
                    <RejectInvitationButton
                        locale={locale}
                        token={token}
                        tenant={tenantSlug}
                    />
                </div>
            </div>
        </div>
    )
}
