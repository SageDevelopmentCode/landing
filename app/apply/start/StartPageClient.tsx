"use client";

import { useId, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import ApplyStepShell from "@/app/apply/_garden/ApplyStepShell";
import { inputCls } from "@/app/parent/_garden/fields";
import { btnSheetPrimary, linkSoft } from "@/app/parent/_garden/ui";
import { loginParent } from "@/app/actions/loginParent";
import {
  sendPasswordResetEmail,
  sendEmailOtp,
  sendSignupOtp,
  verifyEmailOtp,
} from "@/app/actions/auth";

type Mode = "choose" | "create" | "login";

const h1Cls = "sf-display text-4xl leading-[1.05] sm:text-5xl";
const handCls = "sf-hand mb-8 mt-1 text-2xl text-[var(--sf-sage-deep)]";
const otpCls =
  "h-14 w-11 rounded-[14px] bg-white text-center text-xl font-extrabold text-[var(--sf-ink)] ring-2 ring-[var(--sf-ink)]/10 transition focus:outline-none focus:ring-[var(--sf-sage)] sm:w-12";
const errorCls = "mb-6 rounded-[16px] bg-[var(--sf-coral)]/20 px-4 py-3 text-sm font-bold leading-relaxed text-[var(--sf-coral-deep)]";
const messageCls = "mb-6 rounded-[16px] bg-[var(--sf-mint)]/80 px-4 py-3 text-sm font-bold leading-relaxed text-[var(--sf-sage-deep)]";
const backCls =
  "-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-extrabold text-[var(--sf-soft)] transition hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]";

function ChoiceCard({ tint, emoji, title, body, onClick }: { tint: string; emoji: string; title: string; body: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-20 w-full cursor-pointer items-center gap-4 rounded-[28px] bg-white p-5 text-left shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:-translate-y-1 hover:ring-[var(--sf-ink)]/20 focus-visible:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
    >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl ${tint}`} aria-hidden="true">
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-extrabold leading-tight text-[var(--sf-ink)]">{title}</span>
        <span className="mt-0.5 block text-sm font-semibold text-[var(--sf-soft)]">{body}</span>
      </span>
      <span className="text-xl font-extrabold text-[var(--sf-ink)]/40 transition group-hover:translate-x-1 group-hover:text-[var(--sf-ink)]" aria-hidden="true">
        →
      </span>
    </button>
  );
}


export default function StartPageClient() {
  const searchParams = useSearchParams();
  const refCode = searchParams.get("ref") ?? undefined;
  const [mode, setMode] = useState<Mode>("choose");
  const [sharedEmail, setSharedEmail] = useState("");

  const handleSwitchToLogin = (email: string) => {
    setSharedEmail(email);
    setMode("login");
  };
  return (
    <ApplyStepShell
      tint="mint"
      photo={{ src: "/assets/ImageThree.jpg", alt: "Three children exploring the ground together outdoors" }}
      panelTitle="A place where curiosity grows."
      panelNote="Small groups, rich learning, and a private microschool built for families who want something better."
      backHref={mode === "choose" ? "/apply" : undefined}
      backLabel="Back to Apply"
    >
      <AnimatePresence mode="wait">
        {mode === "choose" && <ChooseMode key="choose" setMode={setMode} />}
        {mode === "create" && (
          <CreateMode key="create" setMode={setMode} onSwitchToLogin={handleSwitchToLogin} refCode={refCode} />
        )}
        {mode === "login" && <LoginMode key={`login-${sharedEmail}`} setMode={setMode} defaultEmail={sharedEmail} />}
      </AnimatePresence>
    </ApplyStepShell>
  );
}

/* ── Mode: Choose ── */
function ChooseMode({ setMode }: { setMode: (m: Mode) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
    >
      <h1 className={h1Cls}>Begin your application</h1>
      <p className={handCls}>Get Started</p>

      <div className="flex flex-col gap-4">
        <ChoiceCard
          tint="bg-[var(--sf-mint)]"
          emoji="🌱"
          title="Create an account"
          body="New to Sage Field? Start here."
          onClick={() => setMode("create")}
        />
        <ChoiceCard
          tint="bg-[var(--sf-sky)]"
          emoji="👋"
          title="Log in to continue"
          body="Already started? Pick up where you left off."
          onClick={() => setMode("login")}
        />
      </div>
    </motion.div>
  );
}

/* ── Mode: Create ── */
type CreateView = "otp-email" | "otp-code";

function CreateMode({
  setMode,
  onSwitchToLogin,
  refCode,
}: {
  setMode: (m: Mode) => void;
  onSwitchToLogin: (email: string) => void;
  refCode?: string;
}) {
  const fieldId = useId();
  const router = useRouter();
  const [view, setView] = useState<CreateView>("otp-email");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(""));
  const otpRefs = useRef<(HTMLInputElement | null)[]>(Array(6).fill(null));
  const otpFormRef = useRef<HTMLFormElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOtpChange(index: number, value: string) {
    if (value && !/^\d$/.test(value)) return;
    const next = [...otpDigits];
    next[index] = value;
    setOtpDigits(next);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = [...otpDigits];
    for (let i = 0; i < 6; i++) next[i] = pasted[i] || "";
    setOtpDigits(next);
    if (pasted.length === 6) {
      setTimeout(() => otpFormRef.current?.requestSubmit(), 0);
    } else {
      otpRefs.current[Math.min(pasted.length, 5)]?.focus();
    }
  }

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.set("email", email);
    const result = await sendSignupOtp(fd);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else {
      setOtpEmail(email);
      setView("otp-code");
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpDigits.some((d) => !d)) {
      setError("Please enter all 6 digits");
      return;
    }
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.set("email", otpEmail);
    fd.set("token", otpDigits.join(""));
    fd.set("fullName", fullName);
    if (refCode) fd.set("refCode", refCode);
    const result = await verifyEmailOtp(fd);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.redirectTo) {
      router.push(result.redirectTo);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
    >
      <button
        onClick={() => view === "otp-code" ? (setView("otp-email"), setOtpDigits(Array(6).fill("")), setError(null)) : setMode("choose")}
        className={backCls}
      >
        <span aria-hidden="true">←</span> Back
      </button>

      <h1 className={`${h1Cls} mt-4`}>
        {view === "otp-email" ? "Let\u2019s get you set up" : "Check your inbox"}
      </h1>
      <p className={handCls}>Create Account</p>

      {error && (
        <p role="alert" className={errorCls}>
          {error}
        </p>
      )}

      {view === "otp-email" ? (
        <form className="mb-6 flex flex-col gap-5" onSubmit={handleSendOtp}>
          <p className="text-[15px] font-semibold leading-relaxed text-[var(--sf-soft)]">
            We&apos;ll send a 6-digit code to verify your email — no password needed.
          </p>
          <div>
            <label htmlFor={`${fieldId}-1`} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
              Full Name
            </label>
            <input
              id={`${fieldId}-1`}
              type="text"
              placeholder="Jane Smith"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-2`} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
              Email
            </label>
            <input
              id={`${fieldId}-2`}
              type="email"
              placeholder="jane@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${btnSheetPrimary} mt-2`}
          >
            {loading && <Spinner />}
            {loading ? "Sending…" : "Send verification code"}
          </button>
        </form>
      ) : (
        <form
          ref={otpFormRef}
          className="mb-6 flex flex-col gap-5"
          onSubmit={handleVerifyOtp}
        >
          <p className="text-[15px] font-semibold leading-relaxed text-[var(--sf-soft)]">
            We sent a 6-digit code to{" "}
            <span className="font-extrabold text-[var(--sf-ink)]">{otpEmail}</span>.
            Check your inbox and enter it below.
          </p>
          <div>
            <p className="mb-3 block text-sm font-extrabold text-[var(--sf-ink)]">
              Verification code
            </p>
            <div className="flex justify-center gap-2 sm:gap-2.5">
              {otpDigits.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => { otpRefs.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  onPaste={i === 0 ? handleOtpPaste : undefined}
                  aria-label={`Digit ${i + 1} of 6`}
                  className={otpCls}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${btnSheetPrimary} mt-2`}
          >
            {loading && <Spinner />}
            {loading ? "Verifying…" : "Verify & Create Account"}
          </button>
        </form>
      )}

      <p className="text-center text-sm font-semibold text-[var(--sf-soft)]">
        Already have an account?{" "}
        <button
          onClick={() => onSwitchToLogin(email)}
          className="cursor-pointer rounded-full font-extrabold text-[var(--sf-sage-deep)] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
        >
          Log in
        </button>
      </p>
    </motion.div>
  );
}

/* ── Mode: Login ── */
type LoginView = "otp-email" | "otp-code" | "password" | "forgot";

function LoginMode({
  setMode,
  defaultEmail = "",
}: {
  setMode: (m: Mode) => void;
  defaultEmail?: string;
}) {
  const fieldId = useId();
  const router = useRouter();
  const [view, setView] = useState<LoginView>("otp-email");
  const [email, setEmail] = useState(defaultEmail);
  const [otpEmail, setOtpEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(""));
  const otpRefs = useRef<(HTMLInputElement | null)[]>(Array(6).fill(null));
  const otpFormRef = useRef<HTMLFormElement | null>(null);

  function handleOtpChange(index: number, value: string) {
    if (value && !/^\d$/.test(value)) return;
    const next = [...otpDigits];
    next[index] = value;
    setOtpDigits(next);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    const next = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] || "";
    }
    setOtpDigits(next);
    if (pasted.length === 6) {
      setTimeout(() => otpFormRef.current?.requestSubmit(), 0);
    } else {
      const focusIndex = Math.min(pasted.length, 5);
      otpRefs.current[focusIndex]?.focus();
    }
  }

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    const fd = new FormData();
    fd.set("email", email);
    const result = await sendEmailOtp(fd);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else {
      setOtpEmail(email);
      setView("otp-code");
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpDigits.some((d) => !d)) {
      setError("Please enter all 6 digits");
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    const fd = new FormData();
    fd.set("email", otpEmail);
    fd.set("token", otpDigits.join(""));
    const result = await verifyEmailOtp(fd);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.redirectTo) {
      router.push(result.redirectTo);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await loginParent(email, password);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.redirectTo) {
      router.push(result.redirectTo);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    const result = await sendPasswordResetEmail(email);
    if (result?.error) {
      setError(result.error);
    } else if (result?.message) {
      setMessage(result.message);
    }
    setLoading(false);
  };

  const badgeText =
    view === "otp-email" || view === "otp-code"
      ? "Welcome Back"
      : view === "password"
        ? "Welcome Back"
        : "Reset Password";

  const headingText =
    view === "otp-email" || view === "otp-code"
      ? "Continue your application"
      : view === "password"
        ? "Sign in with password"
        : "Reset your password";

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
    >
      <button
        onClick={() => setMode("choose")}
        className={backCls}
      >
        <span aria-hidden="true">←</span> Back
      </button>

      <h1 className={`${h1Cls} mt-4`}>{headingText}</h1>
      <p className={handCls}>{badgeText}</p>

      {error && (
        <p role="alert" className={errorCls}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" className={messageCls}>
          {message}
        </p>
      )}

      {view === "otp-email" ? (
        <form className="mb-6 flex flex-col gap-5" onSubmit={handleSendOtp}>
          <p className="text-[15px] font-semibold leading-relaxed text-[var(--sf-soft)]">
            Enter your email and we&apos;ll send a 6-digit code — no password
            needed.
          </p>
          <div>
            <label htmlFor={`${fieldId}-3`} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
              Email address
            </label>
            <input
              id={`${fieldId}-3`}
              type="email"
              placeholder="jane@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${btnSheetPrimary} mt-2`}
          >
            {loading && <Spinner />}
            {loading ? "Sending…" : "Send code"}
          </button>

          <button
            type="button"
            onClick={() => {
              setView("password");
              setError(null);
              setMessage(null);
            }}
            className={`${linkSoft} self-center text-[var(--sf-soft)]`}
          >
            Sign in with password instead
          </button>
        </form>
      ) : view === "otp-code" ? (
        <form
          ref={otpFormRef}
          className="mb-6 flex flex-col gap-5"
          onSubmit={handleVerifyOtp}
        >
          <p className="text-[15px] font-semibold leading-relaxed text-[var(--sf-soft)]">
            We sent a 6-digit code to{" "}
            <span className="font-extrabold text-[var(--sf-ink)]">{otpEmail}</span>.
            Check your inbox and enter it below.
          </p>
          <div>
            <p className="mb-3 block text-sm font-extrabold text-[var(--sf-ink)]">
              Verification code
            </p>
            <div className="flex justify-center gap-2 sm:gap-2.5">
              {otpDigits.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpRefs.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  onPaste={i === 0 ? handleOtpPaste : undefined}
                  aria-label={`Digit ${i + 1} of 6`}
                  className={otpCls}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${btnSheetPrimary} mt-2`}
          >
            {loading && <Spinner />}
            {loading ? "Verifying…" : "Verify code"}
          </button>

          <button
            type="button"
            onClick={() => {
              setView("otp-email");
              setOtpDigits(Array(6).fill(""));
              setError(null);
              setMessage(null);
            }}
            className={`${linkSoft} self-center`}
          >
            <span aria-hidden="true">←</span> Use a different email
          </button>
        </form>
      ) : view === "password" ? (
        <form className="mb-6 flex flex-col gap-5" onSubmit={handleSubmit}>
          <div>
            <label htmlFor={`${fieldId}-4`} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
              Email
            </label>
            <input
              id={`${fieldId}-4`}
              type="email"
              placeholder="jane@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-5`} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
              Password
            </label>
            <div className="relative">
              <input
                id={`${fieldId}-5`}
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className={`${inputCls} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setView("forgot");
                setError(null);
                setMessage(null);
              }}
              className={`${linkSoft} -ml-2 mt-1`}
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${btnSheetPrimary} mt-2`}
          >
            {loading ? "Logging in…" : "Log In & View Application"}
          </button>

          <button
            type="button"
            onClick={() => {
              setView("otp-email");
              setError(null);
              setMessage(null);
            }}
            className={`${linkSoft} self-center text-[var(--sf-soft)]`}
          >
            Sign in without password
          </button>
        </form>
      ) : (
        <form
          className="mb-6 flex flex-col gap-5"
          onSubmit={handleForgotSubmit}
        >
          <div>
            <label htmlFor={`${fieldId}-6`} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
              Email address
            </label>
            <input
              id={`${fieldId}-6`}
              type="email"
              placeholder="jane@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${btnSheetPrimary} mt-2`}
          >
            {loading ? "Sending…" : "Send reset link"}
          </button>

          <button
            type="button"
            onClick={() => {
              setView("otp-email");
              setError(null);
              setMessage(null);
            }}
            className={`${linkSoft} self-center`}
          >
            <span aria-hidden="true">←</span> Back to sign in
          </button>
        </form>
      )}

      {(view === "otp-email" || view === "password") && (
        <p className="text-center text-sm font-semibold text-[var(--sf-soft)]">
          Don&apos;t have an account?{" "}
          <button
            onClick={() => setMode("create")}
            className="cursor-pointer rounded-full font-extrabold text-[var(--sf-sage-deep)] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
          >
            Create one
          </button>
        </p>
      )}
    </motion.div>
  );
}

/* ── Spinner ── */
function Spinner() {
  return (
    <svg
      className="animate-spin h-5 w-5"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}
