import { Activity, ArrowRight, Radio } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card, CardTitle, EmptyState, ErrorBox, PageHeader, Spinner, SourceBadge, classTone, fmtTime } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import { FIELD_META } from "../utils/limits";
import type { Features } from "../types/api";

const STATE_TONE = { NOT_CONNECTED: "slate", ONLINE: "green", OFFLINE: "amber" } as const;

export default function Overview() {
  const st = useAsync(api.status, [], 8000);
  const latest = useAsync(() => api.latest(), [], 8000);
  const alerts = useAsync(() => api.alerts({ acknowledged: false, limit: 5 }), [], 8000);
  if (st.error) return <ErrorBox error={st.error} onRetry={st.reload} />;
  if (st.loading || !st.data) return <Spinner />;
  const s = st.data;
  const r = latest.data?.reading;
  return (
    <>
      <PageHeader title="Overview" subtitle="Choose how to analyse plant conditions: stream sensor readings, or enter / upload data manually." />
      <div className="grid gap-4 md:grid-cols-2">
        <Link to="/app/iot" className="group"><Card className="h-full transition group-hover:-translate-y-0.5"><Radio className="mb-2 h-7 w-7 text-emerald-600" aria-hidden /><h2 className="text-lg font-bold">Mode A — IoT Sensor Mode</h2>
          <p className="mt-1 text-sm text-slate-500">Monitor ESP32 readings, or run the clearly labelled simulator.</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">Open <ArrowRight className="h-4 w-4" aria-hidden /></span></Card></Link>
        <Link to="/app/manual" className="group"><Card className="h-full transition group-hover:-translate-y-0.5"><Activity className="mb-2 h-7 w-7 text-emerald-600" aria-hidden /><h2 className="text-lg font-bold">Mode B — Manual Analysis</h2>
          <p className="mt-1 text-sm text-slate-500">Type four readings or upload a CSV / XLSX / JSON dataset.</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">Open <ArrowRight className="h-4 w-4" aria-hidden /></span></Card></Link>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card><CardTitle>Physical device</CardTitle><Badge tone={STATE_TONE[s.device.state]}>{s.device.state.replace("_", " ")}</Badge>
          <p className="mt-2 text-xs text-slate-500">{s.device.state === "NOT_CONNECTED" ? "No ESP32 has sent data. Simulation never counts as hardware." : `Last seen ${fmtTime(s.device.last_seen)}`}</p></Card>
        <Card><CardTitle>ML model</CardTitle>{s.model.trained ? <><Badge tone="green">{s.model.algorithm}</Badge>{s.model.is_synthetic && <span className="ml-2"><Badge tone="amber">Synthetic demo</Badge></span>}</> : <><Badge tone="amber">Not trained</Badge><p className="mt-2 text-xs text-slate-500">Train one in the ML Laboratory.</p></>}</Card>
        <Card><CardTitle>Stored data</CardTitle><p className="text-sm">{s.counts.readings} readings • {s.counts.predictions} predictions • {s.counts.open_alerts} open alerts</p></Card>
      </div>

      <Card className="mt-6">
        <CardTitle aside={r && <SourceBadge source={r.source} />}>Latest reading</CardTitle>
        {!r ? <EmptyState title="No readings yet" text="Run the simulator, send data from an ESP32, or analyse a manual reading." /> : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{(Object.keys(FIELD_META) as (keyof Features)[]).map((k) => <div key={k}><p className="text-xs text-slate-500">{FIELD_META[k].label}</p><p className="text-2xl font-bold">{r[k].toFixed(1)}<span className="ml-1 text-sm font-normal text-slate-500">{FIELD_META[k].unit}</span></p></div>)}</div>
            <p className="mt-3 text-xs text-slate-500">{fmtTime(r.recorded_at)} • device {r.device_id} •{" "}
              {latest.data?.prediction ? <Badge tone={classTone(latest.data.prediction.predicted_class)}>{latest.data.prediction.predicted_class}</Badge> : "no prediction (model not trained)"}</p>
          </>)}
      </Card>

      <Card className="mt-6"><CardTitle aside={<Link to="/app/alerts" className="text-xs font-semibold text-emerald-700">All alerts</Link>}>Recent open alerts</CardTitle>
        {!alerts.data?.length ? <p className="text-sm text-slate-500">No open alerts.</p> : <ul className="space-y-2 text-sm">{alerts.data.map((a) => <li key={a.id} className="flex items-center gap-2"><Badge tone={a.category === "ML_PREDICTION" ? "blue" : "amber"}>{a.category.replace("_", " ")}</Badge>{a.message}</li>)}</ul>}</Card>
    </>
  );
}
