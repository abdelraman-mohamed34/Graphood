"use client"

import { IconCirclePlusFilled, IconMail, IconPalette, type Icon } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Link } from "@/i18n/navigation"
import { useParams, usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: Icon
  }[]
}) {

  const params = useParams()
  const t = useTranslations("dashboard.sidebar")
  const path = usePathname()
  const tenantSlug = params?.tenant_slug as string
  const lastDir = path.split('/').pop()

  const isSiteEditorActive = path.includes("/site-editor/")

  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">

        {/* hidden static btn */}
        <SidebarMenu className="hidden">
          <SidebarMenuItem className="flex items-center gap-2">
            <SidebarMenuButton
              tooltip={t("quickCreate")}
              className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
            >
              <IconCirclePlusFilled />
              <span>{t("quickCreate")}</span>
            </SidebarMenuButton>

            <Button
              size="icon"
              className="size-8 group-data-[collapsible=icon]:opacity-0 hidden"
              variant="outline"
            >
              <IconMail />
              <span className="sr-only">{t("inbox")}</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>

        <SidebarMenu className="gap-1">
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <Link className="flex" href={`/${tenantSlug}/dashboard/${item.url}`}>
                <SidebarMenuButton
                  className={`${item.url.toLowerCase() === lastDir?.toLowerCase() && 'bg-primary text-white hover:bg-primary hover:text-white'}`}
                  tooltip={item.title}>
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          ))}

          {/* Site Editor Link */}
          <SidebarMenuItem>
            <Link className="flex" href={`/site-editor/${tenantSlug}`}>
              <SidebarMenuButton
                className={`${isSiteEditorActive && 'bg-primary text-white hover:bg-primary hover:text-white'}`}
                tooltip={t("siteEditor")}>
                <IconPalette />
                <span>{t("siteEditor")}</span>
              </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup >
  )
}
