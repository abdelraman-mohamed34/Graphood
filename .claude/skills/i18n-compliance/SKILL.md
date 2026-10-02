# i18n Compliance

Ensures all user-facing content is internationalized for both English and Arabic with proper RTL support.

## Supported Locales

- `en` - English (LTR, default)
- `ar` - Arabic (RTL)

## Messages Location

- `src/i18n/messages/en.json`
- `src/i18n/messages/ar.json`

## Rules

### Always Localize

- ✅ User-facing text (labels, buttons, headings)
- ✅ Form validation errors
- ✅ Toast notifications
- ✅ Empty states
- ✅ Error messages
- ✅ Confirmation dialogs
- ✅ Loading states

### Never Hardcode

```typescript
// ❌ WRONG: Hardcoded English string
<button>Save Changes</button>
toast.success("Changes saved successfully");

// ✅ CORRECT: Using i18n
<button>{t('common.save')}</button>
toast.success(t('settings.saveSuccess'));
```

## RTL Compliance

### Use Logical Properties

```css
/* ❌ WRONG: Directional properties */
.container {
  margin-left: 16px;
  padding-right: 24px;
  text-align: left;
}

/* ✅ CORRECT: Logical properties */
.container {
  margin-inline-start: 16px;
  padding-inline-end: 24px;
  text-align: start;
}
```

### Tailwind Utilities

```tsx
// ❌ WRONG: Directional classes
<div className="ml-4 pr-6 text-left">

// ✅ CORRECT: Logical classes
<div className="ms-4 pe-6 text-start">
```

### Avoid Directional Utilities
- Use `ms-*` instead of `ml-*` (margin-start)
- Use `me-*` instead of `mr-*` (margin-end)
- Use `ps-*` instead of `pl-*` (padding-start)
- Use `pe-*` instead of `pr-*` (padding-end)
- Use `start-*` instead of `left-*`
- Use `end-*` instead of `right-*`
- Use `text-start` instead of `text-left`
- Use `text-end` instead of `text-right`

## Navigation Helpers

```typescript
import { Link, useRouter, usePathname } from '@/i18n/navigation';

// These helpers automatically handle locale prefixes
<Link href="/dashboard">Dashboard</Link>
// Renders: /en/dashboard or /ar/dashboard
```

## Update Checklist

When adding user-facing changes:

1. [ ] Added key to `src/i18n/messages/en.json`?
2. [ ] Added translation to `src/i18n/messages/ar.json`?
3. [ ] Used `t()` function in component?
4. [ ] Used logical properties for layout?
5. [ ] Tested in both `en` and `ar` locales?
6. [ ] Verified RTL layout renders correctly?
7. [ ] Updated toast messages to use i18n?

## Message Structure

### Organize by Domain

```json
{
  "common": {
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete"
  },
  "auth": {
    "signIn": "Sign In",
    "signOut": "Sign Out",
    "loginSuccess": "Successfully logged in"
  },
  "dashboard": {
    "title": "Dashboard",
    "welcome": "Welcome back, {name}"
  }
}
```

### Use Nested Keys

```typescript
// Access with dot notation
t('dashboard.settings.general.title')
t('errors.validation.required')
t('toast.tenant.created')
```

## Toast Messages

```typescript
// ❌ WRONG: Hardcoded toast
toast.success("Profile updated successfully");
toast.error("Failed to update profile");

// ✅ CORRECT: Localized toast
toast.success(t('profile.updateSuccess'));
toast.error(t('profile.updateError'));
```

## Form Validation

```typescript
const schema = z.object({
  name: z.string().min(1, t('validation.required')),
  email: z.string().email(t('validation.invalidEmail')),
});
```

## Dynamic Font Loading

```typescript
// Font must support both LTR and RTL scripts
import { Inter, Cairo } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });
const cairo = Cairo({ subsets: ['arabic'] });

// Apply based on locale
<html lang={locale} className={locale === 'ar' ? cairo.className : inter.className}>
```

## Testing RTL

1. Switch locale to `ar` via language selector
2. Verify all layouts flow right-to-left
3. Check that icons and images maintain correct positioning
4. Ensure dropdowns and modals open in correct direction
5. Verify form inputs and buttons align correctly

## Common Mistakes

### Missing Translations
```typescript
// Keys exist in en.json but missing in ar.json
// This causes fallback to English in Arabic locale
```

### Hardcoded Directions
```typescript
// Using fixed directions breaks RTL
<div className="absolute left-0 top-0">
// Should be: absolute start-0 top-0
```

### Non-Localized Toasts
```typescript
// Toast shows English text in Arabic locale
toast.error("An error occurred");
// Should be: toast.error(t('errors.generic'))
```
