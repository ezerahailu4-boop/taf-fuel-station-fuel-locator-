"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/components/auth/AuthProvider";
import { LoginForm } from "@/components/auth/LoginForm";

const LOGO_SRC = "/brand/taf-logo.webp";
const BOT_USERNAME = "taf_fuel_bot";
const REDIRECT_MS = 700;

/* ---------- Keyframes (injected into <head> at runtime) ---------- */

export const keyframesCss = `
@keyframes taf-float {
  0% { transform: translateY(0) rotate(0); }
  50% { transform: translateY(-14px) rotate(2deg); }
  100% { transform: translateY(0) rotate(0); }
}
@keyframes taf-float-reverse {
  0% { transform: translateY(0) rotate(0); }
  50% { transform: translateY(14px) rotate(-2deg); }
  100% { transform: translateY(0) rotate(0); }
}
@keyframes taf-blob {
  0% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(34px, -46px) scale(1.1); }
  66% { transform: translate(-22px, 38px) scale(0.92); }
  100% { transform: translate(0, 0) scale(1); }
}
@keyframes taf-blob-reverse {
  0% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(-34px, 46px) scale(0.92); }
  66% { transform: translate(22px, -38px) scale(1.1); }
  100% { transform: translate(0, 0) scale(1); }
}
@keyframes taf-spin { to { transform: rotate(360deg); } }
@keyframes taf-dotPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
}
@keyframes taf-slideUpFade {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes taf-checkDraw {
  to { stroke-dashoffset: 0; }
}
`;

/** Injects the login keyframes into <head> once (client only). */
function KeyframesInjector() {
  const injected = useRef(false);
  useEffect(() => {
    if (typeof document === "undefined" || injected.current) return;
    if (document.getElementById("taf-login-keyframes")) {
      injected.current = true;
      return;
    }
    const style = document.createElement("style");
    style.id = "taf-login-keyframes";
    style.textContent = keyframesCss;
    document.head.appendChild(style);
    injected.current = true;
    return () => {
      const el = document.getElementById("taf-login-keyframes");
      if (el) el.remove();
      injected.current = false;
    };
  }, []);
  return null;
}

export function LoginPageClient() {
  const { state } = useAuth();
  const router = useRouter();
  const formRef = useRef<{ selectTelegram: () => void } | null>(null);
  const [telegramAnimated, setTelegramAnimated] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  // Inject login keyframes into <head> once (client only).
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById("taf-login-keyframes")) return;
    const style = document.createElement("style");
    style.id = "taf-login-keyframes";
    style.textContent = keyframesCss;
    document.head.appendChild(style);
    return () => {
      const el = document.getElementById("taf-login-keyframes");
      if (el) el.remove();
    };
  }, []);

  useEffect(() => {
    if (state.status === "authenticated") {
      const user = state.user;
      // Brief animated redirect overlay before leaving the login page.
      setRedirecting(true);
      const timer = setTimeout(() => {
        if (user.role === "SUPER_ADMIN" || user.role === "OPERATIONS_ADMIN" || user.role === "VIEWER") {
          router.replace("/admin");
        } else if (user.role === "BRANCH_ADMIN") {
          router.replace("/branch");
        } else {
          router.replace("/");
        }
      }, REDIRECT_MS);
      return () => clearTimeout(timer);
    }
  }, [state, router]);

  const isConnected = state.status === "authenticated";
  const isLoading = state.status === "loading";

  const statusConnectedStyle = { backgroundColor: isConnected ? "rgba(34,197,94,0.08)" : "rgba(245,158,11,0.08)" };
  const statusConnectedClasses = `flex items-center gap-3 px-3.5 py-3 rounded-xl border mb-5 transition-all duration-300 ${isConnected ? "bg-green-50 dark:bg-green-900/20 border-green-200/50 dark:border-green-900/50" : "bg-amber-50 dark:bg-amber-900/10 border-amber-200/40 dark:border-amber-900/40"}`;
  const statusDotClasses = `w-2.5 h-2.5 rounded-full transition-all ${isConnected ? "bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.6)]" : "bg-amber-500 animate-[taf-dotPulse_2s_ease-in-out_infinite]"}`;
  const statusTextClasses = isConnected ? "text-green-700 dark:text-green-300" : "text-amber-700 dark:text-amber-300";
  const statusText = isConnected ? "Telegram account linked — ready to sign in" : "Not connected — link your Telegram account to continue";

  const badgeClasses = isConnected ? "bg-green-100 dark:bg-green-900/30 border border-green-200/40 dark:border-green-900/50 text-green-600 dark:text-green-400" : "bg-amber-100 dark:bg-amber-900/20 border border-amber-200/40 dark:border-amber-900/40 text-amber-600 dark:text-amber-400";

  const handleConnectTelegram = () => {
    // Open the TAF bot in a new tab so the user can start it / get their user ID.
    if (typeof window !== "undefined") {
      window.open(`https://t.me/${BOT_USERNAME}`, "_blank", "noopener,noreferrer");
    }
    setTelegramAnimated(true);
    formRef.current?.selectTelegram();
    setTimeout(() => setTelegramAnimated(false), 400);
  };

  const connectBtnClasses = `w-full min-h-12 rounded-xl font-bold text-sm text-neutral-950 shadow-xl transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2 ${telegramAnimated ? "opacity-90" : ""}`;
  const connectBtnStyle = {
    background: "linear-gradient(135deg, var(--color-brand-orange), var(--color-brand-orange-deep))",
    color: "#fff" as const,
    boxShadow: telegramAnimated ? "0 0 0 0 rgba(243,156,52,0)" : "0 10px 25px -5px rgba(243,156,52,0.35)",
  } as React.CSSProperties;

  if (isLoading) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center p-4 overflow-hidden" style={{ background: "var(--bg)" }}>
        <LoginBackground />
        <div className="relative z-10 w-full max-w-sm">
          <div className="rounded-3xl p-8 backdrop-blur-md border shadow-2xl animate-[taf-slideUpFade_0.6s_ease-out_both]" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full border-2 border-brand-orange border-t-transparent animate-[taf-spin_1s_linear_infinite]" />
              <span className="text-sm font-semibold text-neutral-600 dark:text-neutral-300">Signing in…</span>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Animated redirect overlay (post-login).
  if (redirecting) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center p-4 overflow-hidden" style={{ background: "var(--bg)" }}>
        <LoginBackground />
        <Image src={LOGO_SRC} alt="" width={700} height={700} priority className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center select-none opacity-[0.05] dark:opacity-[0.03] scale-110 object-contain" />
        <div className="relative z-10 w-full max-w-sm">
          <div className="rounded-3xl p-10 border shadow-2xl backdrop-blur-md text-center animate-[taf-slideUpFade_0.5s_ease-out_both]" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-center gap-2 mb-4">
              <svg className="w-10 h-10 text-green-500 dark:text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: "24", strokeDashoffset: "24", animation: "taf-checkDraw 0.6s ease-out forwards" }}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2 className="font-bold text-lg tracking-tight">Welcome back</h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Redirecting you to the dashboard…</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center p-4 overflow-hidden" style={{ background: "var(--bg)" }}>
      <LoginBackground />
      <Image src={LOGO_SRC} alt="" width={700} height={700} priority className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center select-none opacity-[0.05] dark:opacity-[0.03] scale-110 object-contain" />

      <div className="relative z-10 w-full max-w-md">
        {/* Hero brand header */}
        <header className="text-center mb-6 animate-[taf-slideUpFade_0.7s_ease-out_both]">
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white/60 dark:bg-white/5 p-2 ring-1 ring-black/5 shadow-sm">
            <Image src={LOGO_SRC} alt="TAF" width={32} height={32} priority className="rounded-full drop-shadow" />
            <span className="text-xs font-black tracking-tighter uppercase letter-spacing-tight">TAF</span>
          </div>
          <h1 className="mt-4 text-3xl font-black tracking-tight">ነዳጅ አለ</h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">TAF Station Admin Dashboard · Sign in to continue</p>
        </header>

        {/* Telegram connection dashboard card */}
        <section className="rounded-3xl p-5 border shadow-2xl backdrop-blur-md mb-6 animate-[taf-slideUpFade_0.85s_ease-out_both]" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3 mb-5">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 ${badgeClasses}`}>
              <TelegramIcon className={`w-5 h-5 ${isConnected ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"}`} />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight">Connect to Telegram</h2>
              <p className="text-[12px] text-neutral-500 dark:text-neutral-400 leading-snug">
                A Telegram connection is required to access the TAF Station Admin Dashboard.
              </p>
            </div>
          </div>

          {/* Connection status row */}
          <div className={statusConnectedClasses} style={statusConnectedStyle}>
            <span className={statusDotClasses} />
            <span className={statusTextClasses}>{statusText}</span>
          </div>

          {!isConnected ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleConnectTelegram}
                disabled={telegramAnimated}
                className={connectBtnClasses}
                style={connectBtnStyle}
              >
                <span className="flex items-center justify-center gap-2">
                  {telegramAnimated ? (
                    <Spinner className="w-4 h-4 text-neutral-950" />
                  ) : (
                    <>
                      <TelegramIcon className="w-4 h-4" />
                      <ArrowRightIcon className="w-4 h-4" />
                    </>
                  )}
                  {telegramAnimated ? "Opening bot…" : "Connect Telegram Account →"}
                </span>
              </button>
              <p className="text-[11px] text-neutral-400 text-center leading-relaxed">
                Open the TAF bot, start it, then enter your Telegram User ID and the code you receive to sign in.
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border bg-green-50 dark:bg-green-900/20 border-green-200/50 dark:border-green-900/50">
              <CheckIcon className="w-4 h-4 text-green-600 dark:text-green-400" />
              <span className="text-xs font-semibold text-green-700 dark:text-green-300">Telegram linked — sign in below to enter the dashboard</span>
            </div>
          )}
        </section>

        {/* Login form */}
        <div className="rounded-3xl p-6 border shadow-2xl backdrop-blur-md animate-[taf-slideUpFade_1s_ease-out_both]" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <LoginForm ref={formRef} onSuccess={() => {}} />
        </div>

        <p className="text-center text-[11px] text-neutral-400 mt-6 animate-[taf-float_6s_ease-in-out_infinite]">
          ነዳጅ አለ &middot; TAF Fuel Station Admin
        </p>
      </div>
    </main>
  );
}

/* ---------- Animated background ---------- */

function LoginBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute top-[-12%] left-[-10%] w-[600px] h-[600px] rounded-full bg-amber-500/[0.10] blur-[140px] animate-[taf-blob_24s_ease-in-out_infinite]" />
      <div className="absolute bottom-[-12%] right-[-12%] w-[600px] h-[600px] rounded-full bg-[#00843D]/[0.09] blur-[140px] animate-[taf-blob_28s_ease-in-out_infinite_reverse]" />
      <div className="absolute top-[28%] left-[44%] w-[360px] h-[360px] rounded-full bg-brand-orange/[0.11] blur-[100px] animate-[taf-float_8s_ease-in-out_infinite]" />
      <div className="absolute top-[52%] right-[36%] w-[260px] h-[260px] rounded-full bg-[#00c000]/[0.08] blur-[80px] animate-[taf-float_10s_ease-in-out_infinite_reverse]" />
    </div>
  );
}

/* ---------- Inline icons ---------- */

function TelegramIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 3c-1.7 0-3 1.3-3 3v10c0 1.7 1.3 3 3 3h7c0.4 0 0.8-0.1 1.1-0.3l4.9-2.8c0.7-0.4 1.1-1.1 1.1-1.8v-4c0-1.7-1.3-3-3-3H8c-0.4 0-0.8 0.1-1.1 0.3L2 9.4c-0.7 0.4-1.1 1.1-1.1 1.8v4c0 1.7 1.3 3 3 3z" />
      <path d="M8.5 3.3l1.7-1.3L12 4l-3.5 1L2 17l1.8 1L12 22l8-4z" />
    </svg>
  );
}

function ArrowRightIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg className={`animate-[taf-spin_1s_linear_infinite] ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />;
    </svg>
  );
}
