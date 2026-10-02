# Graphood Project Guide

> **Note:** This guide has been split into specialized documentation for better clarity and maintainability.

## Documentation Structure

### Core Rules (Read these first)

- **[ARCHITECTURE.md](.claude/rules/ARCHITECTURE.md)** - Core architecture, directory structure, application flow
- **[AUTH.md](.claude/rules/AUTH.md)** - Authentication, authorization, roles, and permissions
- **[DATA.md](.claude/rules/DATA.md)** - Data validation, query patterns, type safety
- **[BLOCK-SYSTEM.md](.claude/rules/BLOCK-SYSTEM.md)** - **Block registry system, database schema, dynamic rendering**
- **[API-SECURITY.md](.claude/rules/API-SECURITY.md)** - Developer API, webhooks, cron security
- **[SITE-EDITOR.md](.claude/rules/SITE-EDITOR.md)** - Live site editor architecture and postMessage flow
- **[I18N.md](.claude/rules/I18N.md)** - Internationalization, locales, RTL support
- **[WORKFLOWS.md](.claude/rules/WORKFLOWS.md)** - Common implementation workflows with flow diagrams
- **[SECURITY.md](.claude/rules/SECURITY.md)** - Security essentials and best practices
- **[TESTING.md](.claude/rules/TESTING.md)** - Verification commands and testing guidelines
- **[CHECKLIST.md](.claude/rules/CHECKLIST.md)** - Safe task implementation checklist

### Extended Documentation

- **[docs/03-site-editor-architecture-audit.md](docs/03-site-editor-architecture-audit.md)** - Site editor refactoring audit and implementation tracking (Phases 1-4 complete)
- **[docs/04-block-system-architecture.md](docs/04-block-system-architecture.md)** - Detailed block system architecture, current state, and Phase 6 roadmap

## Quick Start

1. Read [ARCHITECTURE.md](.claude/rules/ARCHITECTURE.md) for core concepts
2. Check [CHECKLIST.md](.claude/rules/CHECKLIST.md) before starting any task
3. Refer to specialized docs as needed during implementation

## Project Overview

Graphood is a Next.js 16 App Router multi-tenant SaaS marketplace where users own or join workspace tenants that publish systems. The platform includes subscriptions, developer APIs, billing integration (Kashier), and a live site editor with iframe-based preview.

## Core Principle

**Always follow the application flow:**

```
Client → Hook → Action → Service → Supabase
```

See [ARCHITECTURE.md](.claude/rules/ARCHITECTURE.md) for details.
