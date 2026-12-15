import { z } from "zod"

import { getCollection } from "@/lib/mongodb"
import { nameSchema, objectIdSchema } from "./shared"

export const userRoleSchema = z.enum(["owner", "admin"])
export const userStatusSchema = z.enum(["invited", "active", "deactivated"])
export const languageSchema = z.enum(["es", "en"])

export const userSchema = z
  .object({
    _id: objectIdSchema,
    supabaseUserId: z.uuid().nullable(),
    invitedAt: z.date().optional(),
    activatedAt: z.date().optional(),
    invitationHash: z.string().optional(),
    invitationExpiresAt: z.date().optional(),
    email: z.email().toLowerCase(),
    firstName: nameSchema,
    firstLastName: nameSchema,
    secondLastName: nameSchema.nullable(),
    // Null when unknown; documents saved before the field existed read as null.
    phone: z.string().trim().min(1).nullable().default(null),
    role: userRoleSchema,
    isCommittee: z.boolean(),
    language: languageSchema,
    status: userStatusSchema,
    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .refine((user) => user.status !== "active" || user.supabaseUserId !== null, {
    path: ["supabaseUserId"],
    error: "Active accounts require a linked identity",
  })
  .refine((user) => !user.isCommittee || user.role === "owner", {
    path: ["isCommittee"],
    error: "Only an owner can be a committee member",
  })

export type User = z.infer<typeof userSchema>

// What the admin enters; the rest of the document is set by the server.
export const userInputSchema = z
  .object({
    email: z.email().toLowerCase(),
    firstName: nameSchema,
    firstLastName: nameSchema,
    secondLastName: nameSchema.nullable(),
    role: userRoleSchema,
    isCommittee: z.boolean(),
    language: languageSchema,
  })
  .refine((user) => !user.isCommittee || user.role === "owner", {
    path: ["isCommittee"],
    error: "Only an owner can be a committee member",
  })

export type UserInput = z.infer<typeof userInputSchema>

// What the admin can change afterwards. The e-mail is the Supabase identity
// and stays as invited.
export const userUpdateSchema = z
  .object({
    firstName: nameSchema,
    firstLastName: nameSchema,
    secondLastName: nameSchema.nullable(),
    role: userRoleSchema,
    isCommittee: z.boolean(),
    language: languageSchema,
  })
  .refine((user) => !user.isCommittee || user.role === "owner", {
    path: ["isCommittee"],
    error: "Only an owner can be a committee member",
  })

export const usersCollection = () => getCollection<User>("users")
