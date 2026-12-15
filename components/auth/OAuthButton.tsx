"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function OAuthButton({
  provider,
  invite = false,
  children,
}: {
  provider: "google" | "facebook";
  invite?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("Login");
  const [pending, setPending] = useState(false);

  const handleClick = async () => {
    setPending(true);
    try {
      // A disabled provider otherwise redirects the browser to a JSON error.
      const settings = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`,
        {
          headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (!settings.ok || !(await settings.json()).external?.[provider]) {
        toast.error(t(provider === "google" ? "googleUnavailable" : "facebookUnavailable"));
        setPending(false);
        return;
      }

      const path = invite ? "/auth/invite/finish" : "/auth/callback";
      const { error } = await createClient().auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}${path}` },
      });
      if (error) throw error;
    } catch {
      toast.error(t("signInFailed"));
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      disabled={pending}
      aria-busy={pending}
      onClick={handleClick}
    >
      {children}
      {t(provider === "google" ? "continueWithGoogle" : "continueWithFacebook")}
    </Button>
  );
}
