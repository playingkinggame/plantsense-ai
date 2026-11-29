import { useState } from "react";
import { Badge, Button, Card, EmptyState, ErrorBox, PageHeader, Spinner, SourceBadge, cx, fmtTime } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";

const TONE = { THRESHOLD: "amber", ML_PREDICTION: "blue", HARDWARE: "red" } as const;
const LABEL = { THRESHOLD: "Threshold warning", ML_PREDICTION: "ML prediction", HARDWARE: "Hardware" } as const;

export default function Alerts() {
  const [filter, setFilter] = useState<"open" | "all">("open");
  const a = useAsync(() => api.alerts({ acknowledged: filter === "open" ? false : undefined, limit: 200 }), [filter], 10000);
  return (
    <>
      <PageHeader title="Alerts" subtitle="Threshold warnings (your configured limits), ML predictions (model estimates) and hardware alerts are kept distinct." />
      <div className="mb-4 inline-flex rounded-xl bg-forest-100 p-1 dark:bg-forest-800">{(["open", "all"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={cx("rounded-lg px-4 py-1 text-sm font-semibold capitalize", filter === f ? "bg-white shadow dark:bg-forest-950" : "text-slate-600 dark:text-slate-300")}>{f}</button>)}</div>
      {a.error ? <ErrorBox error={a.error} onRetry={a.reload} /> : a.loading ? <Spinner /> : !a.data?.length ? <EmptyState title="No alerts" text="Alerts appear when readings cross your thresholds or the model suggests stress." /> : (
        <div className="space-y-2">{a.data.map((x) => (
          <Card key={x.id} className={cx("flex flex-wrap items-center gap-3 !p-4", x.acknowledged && "opacity-60")}>
            <Badge tone={TONE[x.category]}>{LABEL[x.category]}</Badge><SourceBadge source={x.source} />
            <p className="min-w-[12rem] flex-1 text-sm">{x.message}</p><span className="text-xs text-slate-500">{fmtTime(x.created_at)}</span>
            <Button variant="ghost" onClick={async () => { await api.ackAlert(x.id, !x.acknowledged); void a.reload(); }}>{x.acknowledged ? "Reopen" : "Acknowledge"}</Button></Card>))}</div>)}
      <p className="mt-4 text-xs text-slate-500">Guidance is cautious: an ML prediction alone is not a reason to change irrigation. Check the plant and soil directly.</p>
    </>
  );
}
