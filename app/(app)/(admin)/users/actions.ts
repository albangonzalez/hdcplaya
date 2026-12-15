"use server"

import { refresh } from "next/cache"
import { ObjectId } from "mongodb"

import { sendInvitation } from "@/lib/invitations"
import { recordAudit } from "@/lib/audit"
import { requireAdmin } from "@/lib/auth"
import { createAdminClient } from "@/lib/supabase/admin"
import { objectIdStringSchema } from "@/models/shared"
import {
  type User,
  userInputSchema,
  userSchema,
  userUpdateSchema,
  usersCollection,
} from "@/models/user"

export type CreateUserResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "emailTaken" | "inviteFailed" | "saveFailed" }

export async function createUser(input: unknown): Promise<CreateUserResult> {
  const admin = await requireAdmin()

  const parsed = userInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: "invalid" }
  }

  const users = usersCollection()
  if (await users.findOne({ email: parsed.data.email })) {
    return { ok: false, error: "emailTaken" }
  }

  const now = new Date()
  const user = userSchema.parse({
    ...parsed.data,
    _id: new ObjectId(),
    supabaseUserId: null,
    status: "invited",
    createdAt: now,
    updatedAt: now,
  })
  try {
    await users.insertOne(user)
    await recordAudit({
      actorId: admin._id,
      action: "create",
      collection: "users",
      documentId: user._id,
      after: user,
    })
  } catch (insertError) {
    console.error("Saving the invited user failed", insertError)
    return { ok: false, error: "saveFailed" }
  }

  refresh()
  return deliverInvitation(user)
}

async function deliverInvitation(user: User): Promise<CreateUserResult> {
  try {
    await sendInvitation(user)
    return { ok: true }
  } catch (error) {
    console.error("Invitation delivery failed", error)
    return { ok: false, error: "inviteFailed" }
  }
}

export async function resendInvitation(id: string): Promise<CreateUserResult> {
  await requireAdmin()
  if (!objectIdStringSchema.safeParse(id).success) return { ok: false, error: "invalid" }
  const user = await usersCollection().findOne({
    _id: new ObjectId(id), status: "invited", supabaseUserId: null,
  })
  if (!user) return { ok: false, error: "invalid" }
  return deliverInvitation(user)
}

export type UpdateUserResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "notFound" | "self" | "saveFailed" }

// Saves the details the admin can change, including the role and committee
// membership.
export async function updateUser(
  id: unknown,
  input: unknown
): Promise<UpdateUserResult> {
  const admin = await requireAdmin()

  const parsedId = objectIdStringSchema.safeParse(id)
  const parsed = userUpdateSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { ok: false, error: "invalid" }
  }

  const users = usersCollection()
  const user = await users.findOne({ _id: new ObjectId(parsedId.data) })
  if (!user) {
    return { ok: false, error: "notFound" }
  }
  // Giving up the admin role oneself could leave the condo without an admin.
  if (user._id.equals(admin._id) && parsed.data.role !== "admin") {
    return { ok: false, error: "self" }
  }

  try {
    const _id = user._id
    const fields = { ...parsed.data, updatedAt: new Date() }
    await users.updateOne({ _id }, { $set: fields })
    await recordAudit({
      actorId: admin._id,
      action: "update",
      collection: "users",
      documentId: _id,
      before: user,
      after: { ...user, ...fields },
    })
  } catch (saveError) {
    console.error("Saving the user failed", saveError)
    return { ok: false, error: "saveFailed" }
  }

  refresh()
  return { ok: true }
}

// Deactivates an account, or gives access back. A deactivated user cannot
// use the app; their document and history are kept.
export async function setUserActive(
  id: unknown,
  active: unknown
): Promise<UpdateUserResult> {
  const admin = await requireAdmin()

  const parsedId = objectIdStringSchema.safeParse(id)
  if (!parsedId.success || typeof active !== "boolean") {
    return { ok: false, error: "invalid" }
  }

  const users = usersCollection()
  const user = await users.findOne({ _id: new ObjectId(parsedId.data) })
  if (!user) {
    return { ok: false, error: "notFound" }
  }
  if (user._id.equals(admin._id)) {
    return { ok: false, error: "self" }
  }

  try {
    const _id = user._id
    const status: User["status"] = active ? (user.supabaseUserId ? "active" : "invited") : "deactivated"
    const fields = { status, updatedAt: new Date() } as const
    const result = await users.updateOne(
      { _id, status: user.status, supabaseUserId: user.supabaseUserId },
      { $set: fields, $unset: { invitationHash: "", invitationExpiresAt: "" } }
    )
    if (!result.matchedCount) return { ok: false, error: "saveFailed" }
    await recordAudit({
      actorId: admin._id,
      action: "update",
      collection: "users",
      documentId: _id,
      before: user,
      after: { ...user, ...fields },
    })

    if (!user.supabaseUserId) {
      refresh()
      return { ok: true }
    }

    // Also closed at Supabase, so no session can be opened or refreshed. The
    // app checks the status itself, so a failure here does not undo it.
    const { error } = await createAdminClient().auth.admin.updateUserById(
      user.supabaseUserId,
      { ban_duration: active ? "none" : "876000h" }
    )
    if (error) {
      console.error("Updating the Supabase ban failed", error)
    }
  } catch (saveError) {
    console.error("Changing the user status failed", saveError)
    return { ok: false, error: "saveFailed" }
  }

  refresh()
  return { ok: true }
}
