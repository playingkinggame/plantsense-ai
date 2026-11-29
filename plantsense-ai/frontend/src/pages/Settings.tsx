import { useEffect, useState } from "react";
import { Badge, Button, Card, CardTitle, ErrorBox, PageHeader, Spinner } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useTheme } from "../hooks/useTheme";
import { ApiError, api } from "../services/api";
import type { AppSettings } from "../types/api";

const NUM: { k: keyof AppSettings; label: string; hint: string; min: number; max: number }[] = [
  { k: "soil_moisture_low", label: "Soil moisture warning below (%)", hint: "Creates a threshold alert when soil moisture falls below this.", min: 0, max: 100 },
  { k: "temperature_high", label: "Temperature warning above (°C)", hint: "Creates a threshold alert above this temperature.", min: -10, max: 60 },
  { k: "humidity_low", label: "Humidity warning below (%)", hint: "Creates a threshold alert below this humidity.", min: 0, max: 100 },
  { k: "refresh_interval_s", label: "Refresh / simulator interval (s)", hint: "How often the dashboard and simulator update.", min: 1, max: 3600 },
  { k: "device_offline_after_s", label: "Mark device offline after (s)", hint: "Seconds without ESP32 data before it shows Offline.", min: 10, max: 86400 },
];

export default function Settings() {
  const s = useAsync(api.settings, []);
  const st = useAsync(api.status, []);
  const theme = useTheme();
  const [form, setForm] = useState<AppSettings | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  useEffect(() => { if (s.data) setForm(s.data); }, [s.data]);
  if (s.error) return <ErrorBox error={s.error} onRetry={s.reload} />;
  if (!form) return <Spinner />;

  async function save() {
    setErr(null); setMsg(null);
    try { await api.saveSettings(form!); setMsg("Settings saved."); void s.reload(); } catch (e) { setErr(e instanceof ApiError ? e : new ApiError(0, "UNKNOWN", "Unexpected error")); }
  }
  return (
    <>
      <PageHeader title="Settings" subtitle="Thresholds and preferences are stored in the backend database." />
      <Card className="mb-4"><CardTitle>Thresholds & refresh</CardTitle>
        <div className="grid gap-4 md:grid-cols-2">{NUM.map((n) => (
          <label key={n.k} className="text-sm font-medium">{n.label}
            <input type="number" min={n.min} max={n.max} value={form[n.k] as number} onChange={(e) => setForm({ ...form, [n.k]: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-forest-200 bg-white px-3 py-2 dark:border-forest-700 dark:bg-forest-950" />
            <span className="text-xs font-normal text-slate-500">{n.hint}</span></label>))}</div></Card>
      <Card className="mb-4"><CardTitle>Notifications</CardTitle>
        {(["email_notifications", "sms_notifications"] as const).map((k) => <label key={k} className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />{k === "email_notifications" ? "Email" : "SMS"} notifications</label>)}
        <p className="text-xs text-slate-500">Internal dashboard alerts always work. External email/SMS delivery is <strong>not configured</strong> in this build, so nothing is sent externally.</p></Card>
      <Card className="mb-4"><CardTitle>Appearance</CardTitle><Button variant="ghost" onClick={theme.toggle}>{theme.dark ? "Switch to light mode" : "Switch to dark mode"}</Button><p className="mt-2 text-xs text-slate-500">Saved in this browser.</p></Card>
      <Card className="mb-4"><CardTitle>System status</CardTitle>
        <ul className="space-y-1 text-sm"><li>Backend: <Badge tone={st.error ? "red" : "green"}>{st.error ? "offline" : "online"}</Badge> <span className="text-xs text-slate-500">{api.baseUrl}</span></li>
          <li>Model: {st.data?.model.trained ? <Badge tone="green">{st.data.model.algorithm}</Badge> : <Badge tone="amber">not trained</Badge>}</li>
          <li>Hardware validated: <Badge>no</Badge> • Scientifically validated: <Badge>no</Badge></li></ul></Card>
      <div className="flex items-center gap-3"><Button onClick={() => void save()}>Save settings</Button>{msg && <span role="status" className="text-sm text-emerald-700">{msg}</span>}</div>
      {err && <div className="mt-3"><ErrorBox error={err} /></div>}
    </>
  );
}
