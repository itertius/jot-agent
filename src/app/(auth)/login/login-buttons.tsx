"use client";

import { Fingerprint, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";
import type { Dict } from "@/lib/i18n";

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.3 1.9 1.3 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}

export function LoginButtons({
  providers,
  labels,
}: {
  providers: { github: boolean; google: boolean };
  labels: Dict["login"];
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  const social = async (provider: "github" | "google") => {
    setPending(provider);
    const { error } = await authClient.signIn.social({ provider, callbackURL: "/" });
    if (error) {
      toast.error(error.message ?? "Sign-in failed");
      setPending(null);
    }
  };

  const passkey = async () => {
    setPending("passkey");
    const res = await authClient.signIn.passkey();
    setPending(null);
    if (res?.error) {
      toast.error(res.error.message ?? "Passkey sign-in failed");
      return;
    }
    router.replace("/");
    router.refresh();
  };

  const spin = (p: string) => pending === p && <Loader2 className="animate-spin" />;

  return (
    <div className="grid gap-3">
      {providers.google && (
        <Button size="lg" disabled={!!pending} onClick={() => social("google")}>
          {spin("google") || <GoogleIcon />}
          {labels.google}
        </Button>
      )}
      {providers.github && (
        <Button size="lg" variant="outline" disabled={!!pending} onClick={() => social("github")}>
          {spin("github") || <GitHubIcon />}
          {labels.github}
        </Button>
      )}
      {!providers.github && !providers.google && (
        <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">{labels.noProviders}</p>
      )}
      <div className="flex items-center gap-3 py-1 text-xs text-muted-foreground">
        <Separator className="flex-1" />
        or
        <Separator className="flex-1" />
      </div>
      <Button size="lg" variant="outline" disabled={!!pending} onClick={passkey}>
        {spin("passkey") || <Fingerprint />}
        {labels.passkey}
      </Button>
    </div>
  );
}
