import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { recordWebhook } from "@/shared/lib/observability/visual-builder-telemetry";

export type GraphoodPublishWebhookPayload = {
  tenantSlug: string;
  pagePath: string;
  publishedRevision: number;
  publishedAt: string;
};

const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 5_000;

function getWebhookUrl(): string | null {
  const configured =
    process.env.GRAPHOOD_PUCK_REVALIDATION_URL ??
    process.env.PUCK_TEST_REVALIDATION_URL ??
    (process.env.PUCK_TEST_BASE_URL
      ? `${process.env.PUCK_TEST_BASE_URL.replace(/\/$/, "")}/api/revalidate/graphood`
      : null);

  if (!configured) return null;

  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" && process.env.NODE_ENV !== "development") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function signPayload(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
}

async function dispatch(payload: GraphoodPublishWebhookPayload): Promise<void> {
  const secret = process.env.GRAPHOOD_WEBHOOK_SECRET?.trim();
  const webhookUrl = getWebhookUrl();
  if (!secret || !webhookUrl) {
    console.warn("Graphood publish webhook is not configured; skipping revalidation.");
    return;
  }

  const body = JSON.stringify(payload);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-graphood-signature": signPayload(secret, timestamp, body),
          "x-graphood-timestamp": timestamp,
          "x-graphood-event": "site.published",
        },
        body,
        signal: controller.signal,
        cache: "no-store",
      });

      if (response.ok) {
        recordWebhook({ tenantSlug: payload.tenantSlug, publishedRevision: payload.publishedRevision, outcome: "success" });
        return;
      }
      throw new Error(`revalidation webhook returned HTTP ${response.status}`);
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
        recordWebhook({ tenantSlug: payload.tenantSlug, publishedRevision: payload.publishedRevision, outcome: "failure" });
        console.error("Graphood publish webhook failed after retries", {
          tenantSlug: payload.tenantSlug,
          publishedRevision: payload.publishedRevision,
          error,
        });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function scheduleGraphoodPublishWebhook(
  payload: GraphoodPublishWebhookPayload,
): Promise<void> {
  return dispatch(payload);
}

export function verifyGraphoodPublishSignature(
  secret: string,
  timestamp: string,
  body: string,
  signature: string,
): boolean {
  const expected = signPayload(secret, timestamp, body);
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(signature, "utf8");
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}
