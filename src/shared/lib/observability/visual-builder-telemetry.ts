import "server-only";

type TelemetryFields = Record<string, string | number | boolean | null | undefined>;
type Outcome = "success" | "failure" | "stale";

function emit(level: "info" | "warn" | "error", event: string, fields: TelemetryFields = {}) {
  const entry = { timestamp: new Date().toISOString(), service: "graphood-control-plane", event, ...fields };
  (level === "error" ? console.error : level === "warn" ? console.warn : console.info)(JSON.stringify(entry));
}

export function recordDraftSave(fields: TelemetryFields & { latencyMs: number; outcome: Outcome }) {
  emit(fields.outcome === "failure" ? "error" : "info", "visual_builder.draft_save", fields);
}

export function recordPublish(fields: TelemetryFields & { latencyMs: number; outcome: Outcome }) {
  emit(fields.outcome === "failure" ? "error" : "info", "visual_builder.publish", fields);
}

export function recordPreviewRejection(fields: TelemetryFields & { reason: "origin" | "source" | "protocol" | "identity" | "stale_revision" }) {
  emit("warn", "visual_builder.preview_message_rejected", fields);
}

export function recordWebhook(fields: TelemetryFields & { outcome: "success" | "failure" | "signature_rejected" }) {
  emit(fields.outcome === "success" ? "info" : "warn", "visual_builder.publish_webhook", fields);
}