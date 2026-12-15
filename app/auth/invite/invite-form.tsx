"use client"

import { useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { GoogleOAuthButton } from "@/components/auth/GoogleOAuthButton"
import { FacebookOAuthButton } from "@/components/auth/FacebookOAuthButton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"

export function InviteForm({ email }: { email: string }) {
  const finish = useRef<HTMLFormElement>(null)
  const t = useTranslations("Invitation")
  const password = useTranslations("SetPassword")
  const error = useSearchParams().get("error")
  const login = useTranslations("Login")
  const [existing, setExisting] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState("")

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = String(form.get("password"))
    if (!existing && value !== form.get("confirm")) return setMessage(password("mismatch"))
    setPending(true)
    try {
      const auth = createClient().auth
      const { data, error } = existing
        ? await auth.signInWithPassword({ email, password: value })
        : await auth.signUp({
            email, password: value,
            options: { emailRedirectTo: window.location.origin + "/auth/invite/finish" },
          })
      if (error) throw error
      if (data.session) {
        finish.current?.requestSubmit()
        return
      }
      setMessage(t("confirm"))
    } catch {
      setMessage(existing ? login("signInFailed") : password("failed"))
    } finally {
      setPending(false)
    }
  }

  return <div className="flex w-full max-w-sm flex-col gap-4">
    <h1 className="text-xl font-semibold">Hacienda del Carmen Playa</h1>
    <p>{t("join", { email })}</p>
    {error && <p role="alert">{error === "identity" ? t("wrong") : login("signInFailed")}</p>}
    <GoogleOAuthButton invite />
    <FacebookOAuthButton invite />
    <form ref={finish} method="post" action="/auth/invite/finish" />
    <form className="grid gap-3" onSubmit={submit}>
      <label>{existing ? login("password") : password("password")}
        <Input name="password" type="password" autoComplete={existing ? "current-password" : "new-password"} required minLength={existing ? 1 : 8} />
      </label>
      {!existing && <label>{password("confirmPassword")}
        <Input name="confirm" type="password" autoComplete="new-password" required minLength={8} />
      </label>}
      <Button type="submit" disabled={pending}>{existing ? login("submit") : password("submit")}</Button>
    </form>
    <Button variant="link" disabled={pending} onClick={() => {
      setExisting(!existing)
      setMessage("")
    }}>{existing ? password("title") : t("existing")}</Button>
    <p role="status">{message}</p>
  </div>
}
