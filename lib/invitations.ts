import { createHash, randomBytes } from "node:crypto"
import type { User as AuthUser } from "@supabase/supabase-js"
import { getSettings } from "@/lib/data/settings"
import { usersCollection, type User } from "@/models/user"

export const invitationCookie = "hdc-invitation"

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function pendingInvitation(token: string) {
  return {
    status: "invited" as const,
    supabaseUserId: null,
    invitationHash: hash(token),
    invitationExpiresAt: { $gt: new Date() },
  }
}

export async function acceptInvitation(token: string, identity: AuthUser) {
  if (!identity.email || !identity.email_confirmed_at || identity.is_anonymous) return false
  const now = new Date()
  const result = await usersCollection().updateOne(
    { ...pendingInvitation(token), email: identity.email.toLowerCase() },
    {
      $set: { supabaseUserId: identity.id, status: "active", activatedAt: now, updatedAt: now },
      $unset: { invitationHash: "", invitationExpiresAt: "" },
    }
  )
  return result.modifiedCount === 1
}

export async function sendInvitation(user: User) {
  const apiKey = process.env.BREVO_API_KEY
  const { MAIL_FROM_EMAIL: email, MAIL_FROM_NAME: name } = await getSettings([
    "MAIL_FROM_EMAIL",
    "MAIL_FROM_NAME",
  ])
  const origin = process.env.APP_URL ??
    (process.env.NODE_ENV === "development" ? "http://localhost:3000" : undefined)
  if (!apiKey || !origin) throw new Error("Missing invitation configuration")
  const url = new URL("/auth/invite/start", origin)
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("APP_URL must use HTTPS")
  }
  const token = randomBytes(32).toString("hex")
  url.searchParams.set("token", token)
  const now = new Date()
  const result = await usersCollection().updateOne(
    { _id: user._id, email: user.email, status: "invited", supabaseUserId: null },
    { $set: {
      invitationHash: hash(token),
      invitationExpiresAt: new Date(now.getTime() + 7 * 86400000),
      invitedAt: now,
      updatedAt: now,
    } }
  )
  if (!result.modifiedCount) throw new Error("Invitation no longer available")

  const es = user.language === "es"
  const subject = es ? "Invitación a Hacienda del Carmen Playa" : "Invitation to Hacienda del Carmen Playa"
  const instructions = es
    ? "Usa este correo para registrarte con Google, Facebook o una contraseña. El enlace vence en 7 días."
    : "Use this email address to join with Google, Facebook or a password. This link expires in 7 days."
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      sender: { name, email },
      to: [{ email: user.email }],
      subject,
      textContent: [subject, instructions, url.href].join("\n\n"),
    }),
  })
  if (!response.ok) throw new Error(`Brevo returned ${response.status}`)
}
