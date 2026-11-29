import { Activity, BarChart3, Bell, Database, FlaskConical, Home, Info, Leaf, Menu, Moon, Radio, Settings as Cog, Sun, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Badge, cx } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useTheme } from "../hooks/useTheme";
import { api } from "../services/api";

const NAV = [
  { to: "/app", label: "Overview", icon: Home, end: true },
  { to: "/app/iot", label: "IoT Monitoring", icon: Radio },
  { to: "/app/manual", label: "Manual Analysis", icon: Activity },
  { to: "/app/datasets", label: "Dataset Manager", icon: Database },
  { to: "/app/ml", label: "ML Laboratory", icon: FlaskConical },
  { to: "/app/analytics", label: "Historical Analytics", icon: BarChart3 },
  { to: "/app/alerts", label: "Alerts", icon: Bell },
  { to: "/app/settings", label: "Settings", icon: Cog },
  { to: "/app/about", label: "About Project", icon: Info },
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { dark, toggle } = useTheme();
  const { data, error } = useAsync(api.status, [], 10000);
  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
          className={({ isActive }) => cx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
            isActive ? "bg-forest-700 text-white dark:bg-emerald-500 dark:text-forest-950" : "text-forest-800 hover:bg-forest-100 dark:text-forest-100 dark:hover:bg-forest-800")}>
          <Icon className="h-4 w-4" aria-hidden />{label}
        </NavLink>
      ))}
    </nav>
  );
  const backend = error ? <Badge tone="red">Backend offline</Badge> : data ? <Badge tone="green">Backend online</Badge> : <Badge>Checking…</Badge>;
  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-forest-100 bg-white/70 p-4 backdrop-blur dark:border-forest-800 dark:bg-forest-900/40 md:block">
        <Link to="/" className="mb-6 flex items-center gap-2 px-2 text-lg font-bold text-forest-900 dark:text-white"><Leaf className="h-5 w-5 text-emerald-600" aria-hidden />PlantSense AI</Link>
        {nav}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-forest-100 bg-white/70 px-4 py-3 backdrop-blur dark:border-forest-800 dark:bg-forest-900/40">
          <button className="rounded-lg p-2 md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <div className="flex items-center gap-2">{backend}{data && !data.model.trained && <Badge tone="amber">Model not trained</Badge>}</div>
          <button onClick={toggle} aria-label="Toggle dark mode" className="rounded-lg p-2 hover:bg-forest-100 dark:hover:bg-forest-800">{dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>
        </header>
        {open && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <div className="absolute left-0 top-0 h-full w-72 bg-white p-4 dark:bg-forest-900">
              <button className="mb-4 rounded-lg p-2" aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>{nav}</div>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
