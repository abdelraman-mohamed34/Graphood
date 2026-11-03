import { z } from "zod";

export const auditActionStatus = [
    "SYSTEM_CREATED",
    "SYSTEM_UPDATED",
    "SYSTEM_DELETED",
    "SYSTEM_STATUS_CHANGED",
    "STAFF_ADDED",
    "STAFF_REMOVED",
    "STAFF_ROLE_UPDATED",
    "INVITATION_SENT",
    "INVITATION_ACCEPTED",
    "SYSTEM_README_APPROVED",
    "SYSTEM_PROFILE_UPDATE_SUBMITTED",
    "SYSTEM_STATUS_ACTIVE",
    "SYSTEM_STATUS_SUSPENDED",
    "SYSTEM_STATUS_REJECTED",
    "SYSTEM_STATUS_PENDING",
    "STAFF_INVITED",
] as const;

export const auditEntityTypes = [
    "system",
    "staff",
    "profile",
    "membership",
    "invitation",
    "platform_staff",
    "tenant",
] as const;

export const auditLogSchema = z.object({
    id: z.string().uuid(),
    actor_id: z.string().uuid().nullable().optional(),
    tenant_id: z.string().uuid().nullable().optional(),
    action: z.enum(auditActionStatus),
    entity_type: z.enum(auditEntityTypes),
    entity_id: z.string().optional().nullable(),
    metadata: z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
        if (JSON.stringify(value).length > 16 * 1024) ctx.addIssue({ code: "custom", message: "Metadata is too large" });
    }).default({}),
    ip_address: z.string().optional().nullable(),
    created_at: z.coerce.date(),
});

export const createAuditLogSchema = auditLogSchema.omit({
    id: true,
    created_at: true,
});

// Server actions must derive attribution from the authenticated request.
export const createClientAuditLogSchema = createAuditLogSchema
    .omit({
        actor_id: true,
        tenant_id: true,
        ip_address: true,
    })
    .strict();

export type AuditLog = z.infer<typeof auditLogSchema>;
export type CreateAuditLogInput = z.infer<typeof createAuditLogSchema>;
export type CreateClientAuditLogInput = z.infer<typeof createClientAuditLogSchema>;
