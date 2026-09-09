# Kashier webhook provisioning failure

The webhook handler rejected authentic Kashier requests because it used the wrong HMAC input and credential. It hashed the complete HTTP body with `KASHIER_WEBHOOK_SECRET`. Kashier signs the sorted fields named by `data.signatureKeys`, with RFC3986-encoded values, using the **Payment API Key** (`KASHIER_API_KEY`). The expected digest is carried in `x-kashier-signature`. The delivery export does not include the HTTP request headers, so their absence in that export is not evidence that Kashier omitted the signature.

The official [webhook verification specification](https://developers.kashier.io/docs/webhooks#step-4-verify-the-signature) and its [known-answer example](https://developers.kashier.io/docs/webhooks#how-the-signature-is-computed-step-by-step) were read on 10 September 2026. The independent published example is covered by a regression test.

## Evidence from the reported order

A read-only query of the configured Supabase project found the reported merchant order `1e2cb277-f556-4fc4-ad1b-0c7ea22c5de1` still `PENDING`, with no subscription and no payment-webhook event record. Its payment was also `PENDING`. This places the failure before event recording and provisioning; it does not demonstrate a tenant-insert or proxy failure. Production request headers and Vercel rejection logs were not available for direct comparison.

The old handler returned `200 OK` on signature rejection and database exceptions. Consequently, the Kashier delivery dashboard could report success without any fulfillment attempt. A log immediately before provisioning likewise did not prove that provisioning completed.

## Implemented behavior

- Verify the documented header against the original `data` fields using the Payment API Key and constant-time comparison. Reject signatures that omit payment-critical fields or contain malformed hex, duplicate keys, or missing values.
- Use the signed `merchantOrderId` to resolve the merchant order. Do not resolve orders through unsigned metadata or assume a Kashier order ID is a payment-session ID.
- Treat a valid signed `pay` notification as the documented payment authority. Remove the incorrect session lookup; reject amount/currency mismatches before writes. Other event types do not create purchases.
- Preserve the payment and provisioning services and their database RPCs. Use transaction ID plus status for event identity and acknowledge only after required processing completes. Previously completed events are skipped; unfinished events remain retryable.
- Return explicit non-success responses for invalid signatures, missing configuration, unmatched orders, and processing failures. Include the failing stage in server logs without emitting the request body or credentials.
- Persist only a small payment receipt, excluding card tokens, source-of-funds data, and customer metadata.

According to [Kashier's response/retry documentation](https://developers.kashier.io/docs/webhooks#step-3-respond-to-events), `200` and `409` acknowledge a delivery; other responses permit retry. The handler therefore uses `500` for fulfillment failures rather than acknowledging them. It retains the existing synchronous processing model because the repository has no durable job queue.

## Verification and operational boundary

Automated tests cover the published signature vector, tampered values, malformed signatures, the reported event structure without a session ID, amount mismatches, duplicate deliveries, retry after provisioning failure, and delayed failure notifications. Route tests mock database services: they verify orchestration and responses, not the deployed database functions themselves.

Validation results: all 23 new regression tests pass; `npx tsc --noEmit`, `npm run build`, lint of all changed TypeScript files, and `git diff --check` pass. The full test suite has 37 passing tests and one existing failure in `tests/actions/update-tenant.action.test.ts` (its admin-client mock lacks `from`). Full-project lint reports an existing `set-state-in-effect` error in `general-settings-form.tsx` and two unused-import warnings outside this change.

No production payment was fabricated, no database write was performed during diagnosis, and no migration or deployment was run. Deploy the fix with the same `KASHIER_API_KEY` used to create the payment, then use Kashier's resend feature for an affected delivery. Confirm `Kashier webhook processed` and the corresponding tenant, subscription, and owner membership before calling the production incident resolved. Earlier deliveries acknowledged with `200` may require explicit resend.
