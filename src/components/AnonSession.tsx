"use client";

// Gives every visitor an anonymous Supabase identity (no registration).
// Cloudflare Turnstile runs only when the browser has no session yet;
// Supabase checks the Turnstile token on its server before creating the user.
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// The Turnstile script adds window.turnstile; tell TypeScript what we use.
declare global {
  interface Window {
    turnstile: {
      render: (
        el: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "error-callback": () => void;
        },
      ) => string;
    };
  }
}

export default function AnonSession() {
  // "checking" -> "needed" (no session yet) -> "done"
  const [state, setState] = useState<"checking" | "needed" | "done">(
    "checking",
  );
  const [error, setError] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // On first load: does this browser already have a session (cookie)?
  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => setState(data.session ? "done" : "needed"));
  }, []);

  // Has a session: render nothing and don't load the Turnstile script.
  if (state !== "needed") return null;

  async function signIn(token: string) {
    const { error } = await createClient().auth.signInAnonymously({
      options: { captchaToken: token },
    });
    if (error) {
      console.error("Anonymous sign-in failed:", error.message);
      setError(true);
    } else {
      setState("done");
    }
  }

  return (
    <div className="flex flex-col items-center gap-1 px-4 pt-2">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onError={() => setError(true)}
        onReady={() => {
          if (!box.current) return;
          window.turnstile.render(box.current, {
            sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
            callback: signIn,
            "error-callback": () => setError(true),
          });
        }}
      />
      {/* Managed mode: usually stays empty, shows a checkbox only if needed. */}
      <div ref={box} />
      {error && (
        <p className="text-sm text-danger" role="alert">
          Provjera nije uspjela. Osvježi stranicu i pokušaj ponovno.
        </p>
      )}
    </div>
  );
}
