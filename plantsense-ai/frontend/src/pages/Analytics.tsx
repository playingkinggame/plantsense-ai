import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, CardTitle, CLASS_COLOR, EmptyState, ErrorBox, PageHeader, Spinner, cx } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import type { Features, Source } from "../types/api";
import { CLASSES } from "../types/api";
import { FIELD_META } from "../utils/limits";

const RANGES = { hour: 3600e3, day: 86400e3, week: 7 * 86400e3 } as const;
const KEYS = Object.keys(FIELD_META) as (keyof Features)[];

export default function Analytics() {
  const [range, setRange] = useState<keyof typeof RANGES>("day");
  const [source, setSource] = useState<Source | "">("");
  const since = useMemo(() => new Date(Date.now() - RANGES[range]).toISOString(), [range]);
  const hist = useAsync(() => api.history({ since, source: source || undefined, limit: 1000 }), [range, source]);
  const preds = useAsync(() => api.predictions(500), [range, source]);
  const alerts = useAsync(() => api.alerts({ limit: 200 }), []);

  const items = useMemo(() => [...(hist.data?.items ?? [])].reverse(), [hist.data]);
  const dist = CLASSES.map((c) => ({ name: c, count: preds.data?.filter((p) => p.predicted_class === c && (!source || p.source === source)).length ?? 0 }));
  const hasSim = items.some((i) => i.source === "SIMULATION");

  function exportCsv() {
    const head = ["recorded_at", "source", "device_id", ...KEYS];
    const rows = items.map((r) => [r.recorded_at, r.source, r.device_id, ...KEYS.map((k) => r[k])].join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([[head.join(","), ...rows].join("\n")], { type: "text/csv" })); a.download = "plantsense_history.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <PageHeader title="Historical Analytics" subtitle="Trends from stored readings. Nothing here is generated for display." right={<Button variant="ghost" disabled={!items.length} onClick={exportCsv}><Download className="h-4 w-4" aria-hidden />Export CSV</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl bg-forest-100 p-1 dark:bg-forest-800">{(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((r) => <button key={r} onClick={() => setRange(r)} className={cx("rounded-lg px-3 py-1 text-sm font-semibold capitalize", range === r ? "bg-white shadow dark:bg-forest-950" : "text-slate-600 dark:text-slate-300")}>{r === "hour" ? "Last hour" : r === "day" ? "Last 24 h" : "Last 7 days"}</button>)}</div>
        <select aria-label="Data source" value={source} onChange={(e) => setSource(e.target.value as Source | "")} className="rounded-xl border border-forest-200 bg-white px-3 py-1.5 text-sm dark:border-forest-700 dark:bg-forest-950">
          <option value="">All sources</option><option value="ESP32">ESP32</option><option value="SIMULATION">Simulation</option><option value="MANUAL">Manual</option></select>
        {hasSim && <Badge tone="amber">Includes SIMULATED DATA</Badge>}
      </div>
      {hist.error ? <ErrorBox error={hist.error} onRetry={hist.reload} /> : hist.loading ? <Spinner /> : items.length < 2 ? (
        <EmptyState title="Not enough data in this period" text="Run the simulator, send ESP32 readings or analyse manual readings, then come back." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">{KEYS.map((k) => (
          <Card key={k}><CardTitle>{FIELD_META[k].label} ({FIELD_META[k].unit})</CardTitle>
            <div className="h-44"><ResponsiveContainer width="100%" height="100%"><LineChart data={items.map((r) => ({ t: new Date(r.recorded_at).toLocaleTimeString(), v: r[k] }))}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="t" hide /><YAxis width={36} fontSize={11} domain={["auto", "auto"]} /><Tooltip /><Line dataKey="v" stroke="#22a06b" dot={false} strokeWidth={2} isAnimationActive={false} /></LineChart></ResponsiveContainer></div></Card>))}</div>)}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card><CardTitle>Predicted-class distribution</CardTitle>
          {dist.every((d) => d.count === 0) ? <p className="text-sm text-slate-500">No predictions stored yet.</p> : <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={dist}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} width={32} fontSize={12} /><Tooltip /><Bar dataKey="count" radius={[6, 6, 0, 0]}>{dist.map((d) => <Cell key={d.name} fill={CLASS_COLOR[d.name]} />)}</Bar></BarChart></ResponsiveContainer></div>}</Card>
        <Card><CardTitle>Alert history</CardTitle><p className="text-sm">{alerts.data?.length ?? 0} alerts stored • {alerts.data?.filter((a) => !a.acknowledged).length ?? 0} open</p>
          <p className="mt-1 text-xs text-slate-500">Manage them on the Alerts page.</p></Card>
      </div>
    </>
  );
}
