import { z } from "zod";

export const contactSchema = z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().optional(),
    category: z.enum(["sales", "techSupport", "partnerships", "general"]),
    subject: z.string().trim().min(2).max(180).refine((value) => !/[\r\n\u0000-\u001f\u007f]/.test(value), "Invalid subject"),
    message: z.string().trim().min(10).max(5000),
    website: z.string().max(0).optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;
