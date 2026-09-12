# <img src="public/images/branding/icon.png" width="38" height="38" align="center" /> Graphood

> A high-performance, enterprise-grade multi-tenant SaaS ecosystem for managing localized business workspaces, developer APIs, subscription lifecycles, and AI-powered workflows.

<p align="left">
  <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=black" alt="Supabase" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/License-Proprietary-red?style=for-the-badge" alt="License" />
</p>

**Live Demo:** [https://www.graphood.com](https://www.graphood.com)

<p align="center">
  <img src="public/images/covers/launch_x.png" alt="Graphood Architecture Preview" width="100%" style="border-radius: 8px;" />
</p>

---

## <img src="https://img.shields.io/badge/-Overview-1e293b?style=flat" align="center" /> Overview

**Graphood** is an end-to-end multi-tenant SaaS architecture designed to provision, scale, and govern digital business workspaces. Engineered with Next.js 16 App Router, it provides strict data isolation, localized (Arabic/English) dashboards, automated payment webhooks, and flexible API subscription guardrails.

> **Architectural Vision:** Graphood eliminates the complexity of building multi-tenant SaaS platforms from scratch by providing a pre-engineered, isolated infrastructure for edge routing, subscription lifecycles, and multi-region localization.

---
## <img src="https://img.shields.io/badge/-System_Architecture-1e293b?style=flat" align="center" /> System Architecture & Request Flow

Graphood uses an edge-level proxy (`src/proxy.ts`) to resolve subdomains and custom domains dynamically, injecting tenant scope headers (`x-tenant-slug`) before forwarding requests to the upstream storefront or serving the published JSON layout feed:

<p align="center">
  <img src="public/images/covers/External Storefront Client-2026-09-12-220350.png" alt="Graphood System Architecture & Request Flow" width="100%" style="border-radius: 8px;" />
</p>

## <img src="https://img.shields.io/badge/-Architecture-1e293b?style=flat" align="center" /> Key Technical Highlights

### <img src="https://img.shields.io/badge/-Enterprise-blue?style=flat-square" align="center" /> Multi-Tenancy & Access Control
- **Isolated Workspace Paths:** Dynamic `/[locale]/[tenant_slug]` routing with server-side tenant validation.
- **Granular RBAC:** Role-based membership enforcement (`Owner`, `Admin`, `Member`) using custom middleware policies and Supabase service boundary checks.
- **Developer API Tokens:** Secure API-key generation with encryption secrets and scoped request verification.

### <img src="https://img.shields.io/badge/-Billing-emerald?style=flat-square" align="center" /> Complete Subscription Lifecycle & Billing
- **Automated Grace Period:** Includes a 3-day `PAST_DUE` grace period before transitioning overdue tenants to `EXPIRED`.
- **Kashier Payment Integration:** Atomic webhook provisioning with event idempotency, signature validation, and automatic monthly cycle extension.
- **Protected Access Guard:** Restricts paid workspace features upon expiration while keeping the subscription renewal dashboard accessible without redirect loops.
- **Automated Cron Worker:** Secure `GET /api/cron/subscriptions` endpoint protected by `CRON_SECRET` Bearer authentication for sending 3-day expiry reminders and transitioning overdue status.

### <img src="https://img.shields.io/badge/-i18n-violet?style=flat-square" align="center" /> Localization & User Experience
- **Full i18n Support:** Built-in localization for Arabic (RTL) and English (LTR).
- **Responsive Dashboard:** Built with Tailwind CSS, Shadcn UI components, Framer Motion animations, and custom OKLCH color palettes.
- **Branded Notification System:** Integrated with Resend for delivering localized system email templates and transactional alerts.

---

## <img src="https://img.shields.io/badge/-Tech_Stack-1e293b?style=flat" align="center" /> Tech Stack & Architecture

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router & Proxy Layout Guards)
- **Language:** [TypeScript](https://www.typescriptlang.org/) (Strict end-to-end type safety with Zod schemas)
- **Database & Auth:** [Supabase](https://supabase.com/) (PostgreSQL, Row Level Security, RPC Functions)
- **State & Data Fetching:** [TanStack Query v5](https://tanstack.com/query) & Server Actions
- **Payment Gateway:** [Kashier Gateway Integration](https://kashier.io/)
- **Email Delivery:** [Resend](https://resend.com/)
- **Styling & UI:** Tailwind CSS, Shadcn UI, Framer Motion, Lucide Icons

---

## 🔒 Confidentiality & Intellectual Property

This repository contains proprietary software and confidential property of **Graphood Inc.** Unauthorized copying, distribution, modification, or exposure of internal logic, API contracts, or system architecture via any medium is strictly prohibited.

© 2026 Graphood Inc. All Rights Reserved.