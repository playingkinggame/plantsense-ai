import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ApiError } from "../services/api";
import type { PlantClass, Source } from "../types/api";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-forest-100 bg-white p-5 shadow-soft dark:border-forest-800 dark:bg-forest-900/60", className)}>{children}</div>;
}
export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold uppercase tracking-wide text-forest-700 dark:text-forest-300">{children}</h3>{aside}</div>;
}
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; loading?: boolean };
export function Button({ variant = "primary", loading, className, children, disabled, ...p }: BtnProps) {
  const v = { primary: "bg-forest-700 text-white hover:bg-forest-600 dark:bg-emerald-500 dark:text-forest-950 dark:hover:bg-emerald-400",
    ghost: "border border-forest-200 text-forest-800 hover:bg-forest-50 dark:border-forest-700 dark:text-forest-100 dark:hover:bg-forest-800",
    danger: "bg-red-600 text-white hover:bg-red-500" }[variant];
  return <button {...p} disabled={disabled || loading} className={cx("inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", v, className)}>
    {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}</button>;
}
export function LinkButton({ to, children, variant = "primary", className }: { to: string; children: ReactNode; variant?: "primary" | "ghost"; className?: string }) {
  const v = variant === "primary" ? "bg-forest-700 text-white hover:bg-forest-600 dark:bg-emerald-500 dark:text-forest-950" : "border border-forest-200 text-forest-800 hover:bg-forest-50 dark:border-forest-700 dark:text-forest-100 dark:hover:bg-forest-800";
  return <Link to={to} className={cx("inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition", v, className)}>{children}</Link>;
}
const BADGE = { green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200", amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  red: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200", slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300", blue: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200" };
export function Badge({ tone = "slate", children }: { tone?: keyof typeof BADGE; children: ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", BADGE[tone])}>{children}</span>;
}
export const classTone = (c: PlantClass) => (c === "Healthy" ? "green" : c === "Water Stress" ? "blue" : "red") as "green" | "blue" | "red";
export const CLASS_COLOR: Record<string, string> = { Healthy: "#22a06b", "Water Stress": "#3b82f6", "Heat Stress": "#ef4444" };
export function SourceBadge({ source }: { source: Source }) {
  if (source === "SIMULATION") return <Badge tone="amber">SIMULATED DATA</Badge>;
  return <Badge tone={source === "ESP32" ? "green" : "slate"}>{source}</Badge>;
}
export function Spinner({ label = "Loading…" }: { label?: string }) {
  return <div role="status" className="flex items-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{label}</div>;
}
export function ErrorBox({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const offline = error.code === "BACKEND_OFFLINE";
  return <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
    <div className="flex-1"><p className="font-semibold">{offline ? "Backend not reachable" : "Something went wrong"}</p><p>{error.message}</p>
      {offline && <p className="mt-1 text-xs opacity-80">Start it with <code>.\run_backend.ps1</code>, then retry.</p>}</div>
    {onRetry && <Button variant="ghost" onClick={onRetry}><RefreshCw className="h-4 w-4" aria-hidden />Retry</Button>}</div>;
}
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center rounded-2xl border border-dashed border-forest-200 p-8 text-center dark:border-forest-700">
    <Inbox className="mb-2 h-8 w-8 text-forest-400" aria-hidden /><p className="font-semibold">{title}</p><p className="mb-3 max-w-md text-sm text-slate-500">{text}</p>{action}</div>;
}
export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold tracking-tight text-forest-900 dark:text-white">{title}</h1>
    {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}</div>{right}</div>;
}
export const fmtTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString() : "—");
export const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
