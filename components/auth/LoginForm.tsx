"use client";

import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from "react";
import Image from "next/image";
import { ApiClientError } from "@/lib/client/api";
import { useAuth } from "./AuthProvider";

export interface LoginFormRef {
  /** Switch the form into the Telegram OTP flow (used by the "Connect Telegram" dashboard). */
  selectTelegram: () => void;
}

interface LoginFormProps {
  onSuccess?: () => void;
}

const inputBase =
  "w-full rounded-xl border px-4 py-3 text-sm outline-none transition-all duration-200 focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/25 disabled:opacity-60 disabled:cursor-not-allowed";
const labelBase = "block space-y-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300";
const fieldWrap = "block space-y-1.5";
const logoSrc = "/brand/taf-logo.webp";
const brandGradient = "bg-gradient-to-br from-brand-orange via-brand-orange-deep to-brand-red-orange";

function TelegramIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 3c-1.7 0-3 1.3-3 3v10c0 1.7 1.3 3 3 3h7c0.4 0 0.8-0.1 1.1-0.3l4.9-2.8c0.7-0.4 1.1-1.1 1.1-1.8v-4c0-1.7-1.3-3-3-3H8c-0.4 0-0.8 0.1-1.1 0.3L2 9.4c-0.7 0.4-1.1 1.1-1.1 1.8v4c0 1.7 1.3 3 3 3z" />
      <path d="M8.5 3.3l1.7-1.3L12 4l-3.5 1L2 17l1.8 1L12 22l8-4z" />
    </svg>
  );
}

function ShieldIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
    </svg>
  );
}

function PhoneIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 0 7h0c0 .78.07 1.52-.22 2.27z" />
    </svg>
  );
}

function ArrowRight({ className = "" }: { className?: string }) {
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

const REMEMBER_KEY = "taf_remember_device";

function loadRemember(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(REMEMBER_KEY) === "1";
  } catch {
    return false;
  }
}

function saveRemember(v: boolean): void {
  try {
    localStorage.setItem(REMEMBER_KEY, v ? "1" : "0");
  } catch {}
  // noop
}

interface PasswordFormProps {
  busy: boolean;
  rememberDevice: boolean;
  onRememberChange: (v: boolean) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

function PasswordForm({ busy, rememberDevice, onRememberChange, onSubmit }: PasswordFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Sign in with your staff password. Leave the username empty to sign in as Super Admin.
      </p>
      <div className="block space-y-1.5">
        <label className="block space-y-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          <span className="flex items-center gap-1">
            <ShieldIcon className="w-3.5 h-3.5" /> Username
          </span>
          <span className="text-neutral-400 font-normal">(optional — Super Admin)</span>
        </label>
        <input
          name="username"
          type="text"
          autoComplete="username"
          placeholder="e.g. operations_admin"
          className={`${inputBase} font-normal`}
          style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        />
      </div>
      <div className="block space-y-1.5">
        <label className="block space-y-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          <span className="flex items-center gap-1">
            <ShieldIcon className="w-3.5 h-3.5" /> Password
          </span>
        </label>
        <div className="relative">
          <input
            name="password"
            type="password"
            autoComplete={rememberDevice ? "current-password" : "off"}
            required
            placeholder="••••••••"
            className={`${inputBase} pr-10`}
            style={{ background: "var(--bg)", borderColor: "var(--border)" }}
          />
          <button type="button" className="absolute right-3 top-2.5 text-[10px] text-neutral-400 hover:text-brand-orange transition">👁️</button>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="remember-password"
          type="checkbox"
          checked={rememberDevice}
          onChange={(e) => onRememberChange(e.target.checked)}
          className="rounded border-neutral-300 text-brand-orange focus:ring-brand-orange bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 cursor-pointer"
          style={{ width: "16px", height: "16px" }}
        />
        <label htmlFor="remember-password" className="text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none">
          Remember this device
        </label>
      </div>
      <button
        type="submit"
        disabled={busy}
        className={`w-full min-h-12 rounded-xl font-bold text-sm text-neutral-950 shadow-lg transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-60 ${brandGradient}`}
      >
        <span className="flex items-center justify-center gap-2">
          {busy ? <Spinner className="w-4 h-4 text-neutral-950" /> : <ArrowRight className="w-4 h-4" />}
          {busy ? "Signing in…" : "Sign in to Admin →"}
        </span>
      </button>
    </form>
  );
}

interface TelegramIdStepProps {
  busy: boolean;
  telegramId: string;
  setTelegramId: (v: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  telegramIdRef: React.RefObject<HTMLInputElement | null>;
  rememberDevice: boolean;
  onRememberChange: (v: boolean) => void;
}

function TelegramIdStep({ busy, telegramId, setTelegramId, onSubmit, telegramIdRef, rememberDevice, onRememberChange }: TelegramIdStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Connect your Telegram account. Enter your numeric Telegram User ID to receive a secure login code from the TAF bot.
      </p>
      <div className="block space-y-1.5">
        <label className="block space-y-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          <span className="flex items-center gap-1">
            <PhoneIcon className="w-3.5 h-3.5" /> Telegram User ID
          </span>
        </label>
        <input
          ref={telegramIdRef}
          className={`${inputBase} font-mono font-bold`}
          inputMode="numeric"
          autoComplete="username"
          placeholder="e.g. 2074368152"
          pattern="\d{1,15}"
          required
          value={telegramId}
          onChange={(e) => setTelegramId(e.target.value.replace(/\D/g, ""))}
          style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        />
        <span className="block text-[11px] text-neutral-400 pt-1">
          Find it in Telegram: open @taf_fuel_bot, or ask the Super Admin.
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="remember-telegram-id"
          type="checkbox"
          checked={rememberDevice}
          onChange={(e) => onRememberChange(e.target.checked)}
          className="rounded border-neutral-300 text-brand-orange focus:ring-brand-orange bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 cursor-pointer"
          style={{ width: "16px", height: "16px" }}
        />
        <label htmlFor="remember-telegram-id" className="text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none">
          Remember this device
        </label>
      </div>
      <button
        type="submit"
        disabled={busy || telegramId.length === 0}
        className={`w-full min-h-12 rounded-xl font-bold text-sm text-neutral-950 shadow-lg transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-60 ${brandGradient}`}
      >
        <span className="flex items-center justify-center gap-2">
          {busy ? <Spinner className="w-4 h-4 text-neutral-950" /> : <ArrowRight className="w-4 h-4" />}
          {busy ? "Sending code…" : "Send Telegram Code →"}
        </span>
      </button>
    </form>
  );
}

interface TelegramCodeStepProps {
  busy: boolean;
  code: string;
  setCode: (v: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onReset: () => void;
  rememberDevice: boolean;
  onRememberChange: (v: boolean) => void;
}

function TelegramCodeStep({ busy, code, setCode, onSubmit, onReset, rememberDevice, onRememberChange }: TelegramCodeStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Check your Telegram messages from @taf_fuel_bot. Enter the code you received.
      </p>
      <div className="block space-y-1.5">
        <label className="block space-y-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          <span className="flex items-center gap-1">
            <CheckIcon className="w-3.5 h-3.5" /> 6-Digit Code
          </span>
        </label>
        <input
          id="otp-code"
          className={`${inputBase} tracking-widest text-center font-mono font-bold text-base`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="\d{6}"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          id="remember-telegram-code"
          type="checkbox"
          checked={rememberDevice}
          onChange={(e) => onRememberChange(e.target.checked)}
          className="rounded border-neutral-300 text-brand-orange focus:ring-brand-orange bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 cursor-pointer"
          style={{ width: "16px", height: "16px" }}
        />
        <label htmlFor="remember-telegram-code" className="text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none">
          Remember this device
        </label>
      </div>
      <button
        type="submit"
        disabled={busy || code.length !== 6}
        className={`w-full min-h-12 rounded-xl font-bold text-sm text-neutral-950 shadow-lg transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-60 ${brandGradient}`}
      >
        <span className="flex items-center justify-center gap-2">
          {busy ? <Spinner className="w-4 h-4 text-neutral-950" /> : <CheckIcon className="w-4 h-4" />}
          {busy ? "Verifying…" : "Verify & Sign in →"}
        </span>
      </button>
      <div className="pt-2">
        <button
          type="button"
          onClick={onReset}
          className="text-xs text-neutral-400 hover:text-brand-orange underline decoration-1 decoration-neutral-200/40 transition"
        >
          ← Change Telegram ID
        </button>
      </div>
    </form>
  );
}

export const LoginForm = forwardRef(function LoginForm({ onSuccess }: LoginFormProps, ref) {
  const { loginWithPassword, loginWithCode, requestCode } = useAuth();
  const [useTelegramOtp, setUseTelegramOtp] = useState(false);
  const [telegramId, setTelegramId] = useState("");
  const [code, setCode] = useState("");
  const [otpStep, setOtpStep] = useState<"id" | "code">("id");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberDevice, setRememberDevice] = useState(loadRemember);

  const saveRemember = useCallback((v: boolean) => {
    setRememberDevice(v);
    saveRemember(v);
  }, []);

  const telegramIdRef = useRef<HTMLInputElement | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      selectTelegram: () => {
        setUseTelegramOtp(true);
        setOtpStep("id");
        setError(null);
        setTimeout(() => telegramIdRef.current?.focus(), 100);
      },
    }),
    []
  );

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    saveRemember(rememberDevice);
    const el = e.currentTarget as HTMLFormElement;
    const passwordInput = el.querySelector('input[name="password"]') as HTMLInputElement | null;
    const usernameInput = el.querySelector('input[name="username"]') as HTMLInputElement | null;
    const password = passwordInput?.value.trim() ?? "";
    const username = usernameInput?.value.trim() ?? undefined;
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await loginWithPassword(password, username);
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof ApiClientError && err.status === 401
          ? "Incorrect username or password. Please try again."
          : err instanceof Error
          ? err.message
          : "Failed to sign in. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    saveRemember(rememberDevice);
    setBusy(true);
    setError(null);
    try {
      await requestCode(telegramId.trim());
      setOtpStep("code");
      setTimeout(() => {
        const c = document.getElementById("otp-code");
        c?.focus();
      }, 100);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to request code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    saveRemember(rememberDevice);
    setBusy(true);
    setError(null);
    try {
      await loginWithCode(telegramId.trim(), code.trim());
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof ApiClientError && err.status === 401
          ? "Invalid verification code. Please try again."
          : "Failed to verify code. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  const pwTab = !useTelegramOtp ? brandGradient : "";
  const tgTab = useTelegramOtp ? brandGradient : "";

  return (
    <div className="mx-auto w-full max-w-sm space-y-6 rounded-3xl p-7 shadow-2xl border ring-1 ring-black/5 backdrop-blur-md" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      {/* Brand header */}
      <div className="flex flex-col items-center gap-3">
        <div className="relative z-10 rounded-2xl bg-white/90 dark:bg-neutral-900 p-1.5 ring-1 ring-black/10 shadow-xl">
          <Image src={logoSrc} alt="TAF" width={40} height={40} priority className="round-full drop-shadow" />
        </div>
        <div>
          <h2 className="text-xl font-black tracking-tight text-neutral-900 dark:text-white">TAF Admin Sign In</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Super Admin &amp; Staff Portal</p>
        </div>
      </div>

      {/* Auth method tabs */}
      <div className="grid grid-cols-2 p-1.5 rounded-2xl border border-neutral-200/60 dark:border-neutral-700/50 bg-neutral-50/50 dark:bg-neutral-900/40">
        <button
          type="button"
          onClick={() => { setUseTelegramOtp(false); setError(null); }}
          className={`py-2.5 text-xs font-bold rounded-xl transition-all ${pwTab ? brandGradient + " text-neutral-950 shadow-sm" : "text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"}`}
        >
          <ShieldIcon className="w-3.5 h-3.5 mr-1.5" /> 🔑 Password
        </button>
        <button
          type="button"
          onClick={() => { setUseTelegramOtp(true); setError(null); }}
          className={`py-2.5 text-xs font-bold rounded-xl transition-all ${tgTab ? brandGradient + " text-neutral-950 shadow-sm" : "text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"}`}
        >
          <TelegramIcon className="w-3.5 h-3.5 mr-1.5" /> 📱 Telegram Code
        </button>
      </div>

      {!useTelegramOtp ? (
        <PasswordForm
          busy={busy}
          rememberDevice={rememberDevice}
          onRememberChange={setRememberDevice}
          onSubmit={handlePasswordSubmit}
        />
      ) : (
        <div className="space-y-4">
          {otpStep === "id" ? (
            <TelegramIdStep
              busy={busy}
              telegramId={telegramId}
              setTelegramId={setTelegramId}
              onSubmit={handleSendOtp}
              telegramIdRef={telegramIdRef}
              rememberDevice={rememberDevice}
              onRememberChange={setRememberDevice}
            />
          ) : (
            <TelegramCodeStep
              busy={busy}
              code={code}
              setCode={setCode}
              onSubmit={handleVerifyOtp}
              onReset={() => { setOtpStep("id"); setError(null); }}
              rememberDevice={rememberDevice}
              onRememberChange={setRememberDevice}
            />
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-50/60 dark:bg-red-950/20 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400 font-medium shadow-sm">
          {error}
        </div>
      )}
    </div>
  );
});

LoginForm.displayName = "LoginForm";

export default LoginForm;
