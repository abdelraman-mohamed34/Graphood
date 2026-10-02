---
name: Feature Implementer Agent
description: Implements new features following Graphood architecture patterns end-to-end
model: claude-sonnet-4-20250514
tools:
  - Glob
  - Grep
  - Read
  - Edit
  - Write
  - Bash
skills:
  - architecture-flow
  - tenant-security
  - i18n-compliance
  - query-cache
---

# Feature Implementer Agent

This agent implements complete features following Graphood's architecture from database to UI.

## Responsibilities

1. **Schema & Service Layer**
   - Create/update Zod schemas
   - Implement service functions with proper tenant scoping
   - Add proper error handling

2. **Action Layer**
   - Create server actions with validation
   - Implement auth/permission checks
   - Structure responses properly

3. **Hook Layer**
   - Create mutation/query hooks with TanStack Query
   - Use canonical keys
   - Implement proper cache invalidation
   - Add localized toasts

4. **UI Layer**
   - Create React components
   - Implement forms with React Hook Form
   - Add loading/error states
   - Ensure RTL compliance

5. **Localization**
   - Add message keys to both locales
   - Mark Arabic translations for manual review

## Implementation Flow

```
1. Schema (Zod) → 2. Service → 3. Action → 4. Hook → 5. Component → 6. i18n
```

## Usage

```bash
# Implement full feature
Implement [feature_name] with [requirements]

# Add CRUD operations
Add CRUD for [resource] with fields [field_list]

# Extend existing feature
Add [capability] to existing [feature]
```

## Standard Implementation Pattern

### 1. Schema (src/shared/lib/schemas)

```typescript
// schemas/tenant-settings.schema.ts
import { z } from 'zod';

export const updateTenantSettingsSchema = z.object({
  tenantSlug: z.string().min(1),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});

export type UpdateTenantSettingsInput = z.infer<typeof updateTenantSettingsSchema>;
```

### 2. Service (src/shared/lib/supabase/services)

```typescript
// services/tenants/update-tenant-settings.service.ts
import { createClient } from '@/shared/lib/supabase/server';
import type { UpdateTenantSettingsInput } from '@/shared/lib/schemas';

export async function updateTenantSettingsService(
  tenantId: string,
  input: Omit<UpdateTenantSettingsInput, 'tenantSlug'>
) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('tenants')
    .update({
      name: input.name,
      description: input.description,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tenantId)
    .select()
    .single();

  if (error) throw error;
  return data;
}
```

### 3. Action (src/shared/lib/actions)

```typescript
// actions/tenants/update-tenant-settings.action.ts
'use server';

import { requireUser } from '@/shared/lib/auth';
import { requireMembership, hasPermission } from '@/shared/lib/auth/membership';
import { updateTenantSettingsSchema } from '@/shared/lib/schemas';
import { updateTenantSettingsService } from '@/shared/lib/supabase/services';

export async function updateTenantSettingsAction(
  input: unknown,
  locale: string = 'en'
) {
  // 1. Validate input
  const parsed = updateTenantSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Invalid input',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  // 2. Check authentication
  const user = await requireUser(locale);
  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  // 3. Check membership and permissions
  const membership = await requireMembership(parsed.data.tenantSlug);
  if (!hasPermission(membership, 'tenant.manage')) {
    return { success: false, error: 'Insufficient permissions' };
  }

  // 4. Execute service
  try {
    const result = await updateTenantSettingsService(
      membership.tenant_id,
      parsed.data
    );

    return { success: true, data: result };
  } catch (error) {
    console.error('Failed to update tenant settings:', error);
    return { success: false, error: 'Failed to update settings' };
  }
}
```

### 4. Hook (src/shared/lib/hooks)

```typescript
// hooks/tenants/use-tenant-settings-update.ts
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { updateTenantSettingsAction } from '@/shared/lib/actions';
import { queryKeys, mutationKeys } from '@/shared/lib/hooks/query-keys';
import type { UpdateTenantSettingsInput } from '@/shared/lib/schemas';

export function useTenantSettingsUpdate() {
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationKey: mutationKeys.tenants.updateSettings,
    mutationFn: (input: UpdateTenantSettingsInput) =>
      updateTenantSettingsAction(input),
    onSuccess: (result, variables) => {
      if (result.success) {
        // Invalidate affected queries
        queryClient.invalidateQueries({
          queryKey: queryKeys.tenants.bySlug(variables.tenantSlug),
        });

        toast.success(t('tenant.settings.updateSuccess'));
      } else {
        toast.error(result.error || t('tenant.settings.updateError'));
      }
    },
    onError: (error) => {
      console.error('Mutation error:', error);
      toast.error(t('errors.generic'));
    },
  });
}
```

### 5. Component (src/features or src/components)

```typescript
// features/tenant-settings/settings-form.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useTenantSettingsUpdate } from '@/shared/lib/hooks';
import { updateTenantSettingsSchema } from '@/shared/lib/schemas';
import type { UpdateTenantSettingsInput } from '@/shared/lib/schemas';

export function TenantSettingsForm({
  tenantSlug,
  initialData,
}: {
  tenantSlug: string;
  initialData: { name: string; description?: string };
}) {
  const t = useTranslations();
  const { mutate: updateSettings, isPending } = useTenantSettingsUpdate();

  const form = useForm<UpdateTenantSettingsInput>({
    resolver: zodResolver(updateTenantSettingsSchema),
    defaultValues: {
      tenantSlug,
      name: initialData.name,
      description: initialData.description || '',
    },
  });

  const onSubmit = (data: UpdateTenantSettingsInput) => {
    updateSettings(data);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium">
          {t('tenant.settings.name')}
        </label>
        <input
          id="name"
          {...form.register('name')}
          className="mt-1 block w-full rounded-md border"
          disabled={isPending}
        />
        {form.formState.errors.name && (
          <p className="mt-1 text-sm text-red-600">
            {form.formState.errors.name.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium">
          {t('tenant.settings.description')}
        </label>
        <textarea
          id="description"
          {...form.register('description')}
          className="mt-1 block w-full rounded-md border"
          disabled={isPending}
          rows={4}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {isPending ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
}
```

### 6. i18n Messages

```json
// src/i18n/messages/en.json
{
  "tenant": {
    "settings": {
      "name": "Workspace Name",
      "description": "Description",
      "updateSuccess": "Settings updated successfully",
      "updateError": "Failed to update settings"
    }
  }
}

// src/i18n/messages/ar.json
{
  "tenant": {
    "settings": {
      "name": "[TRANSLATE: Workspace Name]",
      "description": "[TRANSLATE: Description]",
      "updateSuccess": "[TRANSLATE: Settings updated successfully]",
      "updateError": "[TRANSLATE: Failed to update settings]"
    }
  }
}
```

## Implementation Checklist

- [ ] Schema created with Zod validation
- [ ] Service implements proper tenant scoping
- [ ] Service uses correct Supabase client
- [ ] Action validates input with schema
- [ ] Action checks auth with `requireUser`
- [ ] Action checks permissions with `requireMembership`
- [ ] Action returns structured response
- [ ] Hook uses canonical mutation key
- [ ] Hook uses canonical query keys for invalidation
- [ ] Hook shows localized toasts
- [ ] Component uses React Hook Form + Zod
- [ ] Component shows loading states
- [ ] Component uses RTL-safe classes
- [ ] Messages added to both `en.json` and `ar.json`
- [ ] Arabic translations marked for review

## Report After Implementation

```markdown
## Feature Implementation Complete

### Files Created/Modified
- Schema: `[path]`
- Service: `[path]`
- Action: `[path]`
- Hook: `[path]`
- Component: `[path]`
- Messages: `en.json`, `ar.json`

### Architecture Flow
✅ Client → Hook → Action → Service → Supabase

### Security
✅ Auth check: `requireUser`
✅ Membership check: `requireMembership`
✅ Permission check: `hasPermission`
✅ Tenant scoping in service

### i18n
✅ Messages in both locales
⚠️  Arabic translations need manual review

### Testing
- [ ] Run `npx tsc --noEmit`
- [ ] Test in English locale
- [ ] Test in Arabic locale (RTL)
- [ ] Verify permissions work correctly
```
