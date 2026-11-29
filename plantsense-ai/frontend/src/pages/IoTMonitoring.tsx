import { Pause, Play, Square, Unplug, TriangleAlert } from "lucide-react";
import { useCallback } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, CardTitle, ErrorBox, PageHeader, Spinner, classTone, fmtTime } from "../components/ui";
import { type SimStatus, useSimulator } from "../features/useSimulator";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import type { Features } from "../types/api";
import { BOUNDS, FIELD_META } from "../utils/limits";

const SIM_LABEL: Record<SimStatus, { text: string; tone: "slate" | "amber" | "green" | "red" }> = {
  stopped: { text: "Not Connected", tone: "slate" }, connecting: { text: "Connecting", tone: "amber" }, running: { text: "Online", tone: "green" },
  paused: { text: "Paused", tone: "amber" }, disconnected: { text: "Offline (sensor disconnected)", tone: "amber" }, error: { text: "Error", tone: "red" },
};
const KEYS = Object.keys(FIELD_META) as (keyof Features)[];

export default function IoTMonitoring() {
  const status = useAsync(api.status, [], 5000);
  const settings = useAsync(api.settings, []);
  const sim = useAsync(() => api.history({ source: "SIMULATION", limit: 60 }), []);
  const esp = useAsync(() => api.latest("ESP32"), [], 5000);
  const refresh = useCallback(() => { void sim.reload(); }, [sim]);
  const interval = Math.max(1, settings.data?.refresh_interval_s ?? 3) * 1000;
  const s = useSimulator(Math.min(interval, 3000), refresh);

  if (status.error) return <ErrorBox error={status.error} onRetry={status.reload} />;
  if (!status.data) return <Spinner />;
  const dev = status.data.device;
  const series = [...(sim.data?.items ?? [])].reverse().map((r) => ({ t: new Date(r.recorded_at).toLocaleTimeString(), ...r }));
  const running = s.status === "running" || s.status === "connecting" || s.status === "error";
  const sl = SIM_LABEL[s.status];

  return (
    <>
      <PageHeader title="IoT Monitoring" subtitle="Physical ESP32 readings and a separate, clearly labelled simulator." />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle aside={<Badge tone="green">PHYSICAL HARDWARE</Badge>}>ESP32 device</CardTitle>
          <Badge tone={dev.state === "ONLINE" ? "green" : dev.state === "OFFLINE" ? "amber" : "slate"}>{dev.state === "NOT_CONNECTED" ? "Not Connected" : dev.state === "ONLINE" ? "Online" : "Offline"}</Badge>
          {esp.data?.reading ? (
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">{KEYS.map((k) => <div key={k}><span className="text-slate-500">{FIELD_META[k].label}: </span><strong>{esp.data!.reading![k].toFixed(1)} {FIELD_META[k].unit}</strong></div>)}
              <p className="col-span-2 text-xs text-slate-500">Last reading {fmtTime(esp.data.reading.recorded_at)} • {esp.data.prediction ? <Badge tone={classTone(esp.data.prediction.predicted_class)}>{esp.data.prediction.predicted_class}</Badge> : "no prediction"}</p></div>
          ) : <p className="mt-3 text-sm text-slate-500">No ESP32 has connected yet. Flash <code>esp32/plantsense_esp32.ino</code> and point it at this backend (see docs). Hardware integration is <strong>untested</strong>.</p>}
        </Card>

        <Card>
          <CardTitle aside={<Badge tone="amber">SIMULATED DATA — DEMO MODE</Badge>}>Simulator</CardTitle>
          <div className="mb-3 flex items-center gap-2"><span className="text-sm text-slate-500">Simulated device:</span><Badge tone={sl.tone}>{sl.text}</Badge></div>
          <div className="flex flex-wrap gap-2">
            {s.status === "stopped" ? <Button onClick={s.start}><Play className="h-4 w-4" aria-hidden />Start</Button> : <Button variant="ghost" onClick={s.stop}><Square className="h-4 w-4" aria-hidden />Stop</Button>}
            <Button variant="ghost" disabled={!running || s.status === "paused"} onClick={s.pause}><Pause className="h-4 w-4" aria-hidden />Pause</Button>
            <Button variant="ghost" disabled={s.status !== "paused"} onClick={s.resume}><Play className="h-4 w-4" aria-hidden />Resume</Button>
            <Button variant="ghost" disabled={s.status !== "running" && s.status !== "disconnected"} onClick={s.toggleDisconnect}><Unplug className="h-4 w-4" aria-hidden />{s.status === "disconnected" ? "Reconnect sensor" : "Disconnect sensor"}</Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["normal", "drying", "heating"] as const).map((sc) => <Button key={sc} variant={s.scenario === sc ? "primary" : "ghost"} disabled={s.status === "stopped"} onClick={() => s.setScenario(sc)}>{sc === "normal" ? "Normal" : sc === "drying" ? "Drying soil" : "Rising temperature"}</Button>)}
            <Button variant="ghost" disabled={s.status === "stopped"} onClick={() => void s.sendAbnormal()}><TriangleAlert className="h-4 w-4" aria-hidden />Send invalid reading</Button>
          </div>
          <div className="mt-4 grid gap-2">{KEYS.map((k) => (
            <label key={k} className="grid grid-cols-[8rem_1fr_3.5rem] items-center gap-2 text-xs"><span>Base {FIELD_META[k].label.toLowerCase()}</span>
              <input type="range" min={BOUNDS[k][0] > -10 ? BOUNDS[k][0] : 0} max={k === "temperature" ? 50 : BOUNDS[k][1]} value={s.base[k]} onChange={(e) => s.setBase(k, Number(e.target.value))} aria-label={`Base ${FIELD_META[k].label}`} />
              <span className="text-right font-semibold">{s.base[k]}</span></label>))}</div>
          {s.message && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{s.message}</p>}
          {s.last && !s.last.model_available && <p className="mt-2 text-xs text-slate-500">Readings are stored. ML model not trained yet, so no prediction is shown.</p>}
          {s.last?.prediction && <p className="mt-2 text-sm">Latest simulated prediction: <Badge tone={classTone(s.last.prediction.predicted_class)}>{s.last.prediction.predicted_class}</Badge>{s.last.prediction.confidence !== null && <span className="ml-2 text-xs text-slate-500">model-estimated probability {(s.last.prediction.confidence * 100).toFixed(0)}%</span>}</p>}
        </Card>
      </div>

      <Card className="mt-6">
        <CardTitle aside={<Badge tone="amber">SIMULATED DATA</Badge>}>Stored simulated readings (last 60)</CardTitle>
        {series.length < 2 ? <p className="text-sm text-slate-500">Start the simulator to see charts. Values come from the database, not browser memory.</p> : (
          <div className="grid gap-4 md:grid-cols-2">{KEYS.map((k) => (
            <div key={k} className="h-44"><p className="mb-1 text-xs font-semibold text-slate-500">{FIELD_META[k].label} ({FIELD_META[k].unit})</p>
              <ResponsiveContainer width="100%" height="90%"><LineChart data={series}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="t" hide /><YAxis domain={["auto", "auto"]} width={36} fontSize={11} /><Tooltip /><Line type="monotone" dataKey={k} stroke="#22a06b" dot={false} strokeWidth={2} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>))}</div>)}
      </Card>
    </>
  );
}
