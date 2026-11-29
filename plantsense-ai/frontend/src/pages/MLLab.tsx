import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, CardTitle, ErrorBox, PageHeader, Spinner, fmtTime, pct } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { ApiError, api } from "../services/api";

export default function MLLab() {
  const metrics = useAsync(api.modelMetrics, []);
  const history = useAsync(api.modelHistory, []);
  const datasets = useAsync(api.datasets, []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [dsId, setDsId] = useState<string>("");

  async function train() {
    const label = dsId ? `dataset #${dsId}` : "a fresh SYNTHETIC demo dataset";
    if (!confirm(`Train Random Forest, SVM and KNN on ${label}? The best model by macro-F1 becomes the active model.`)) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await api.train(dsId ? Number(dsId) : undefined);
      setMsg(`Trained. Selected ${r.summary.algorithm} (macro-F1 ${pct(r.summary.f1_macro)} on the held-out test split).`);
      await Promise.all([metrics.reload(), history.reload(), datasets.reload()]);
    } catch (e) { setErr(e instanceof ApiError ? e : new ApiError(0, "UNKNOWN", "Unexpected error")); } finally { setBusy(false); }
  }

  const m = metrics.data;
  const sel = m?.metrics ? m.metrics.candidates[m.metrics.selected] : null;
  return (
    <>
      <PageHeader title="ML Laboratory" subtitle="Train, compare and inspect the classifier. All numbers shown come from real evaluation on a held-out test split." />
      <Card className="mb-6">
        <CardTitle>Train</CardTitle>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium">Training data
            <select value={dsId} onChange={(e) => setDsId(e.target.value)} className="mt-1 block rounded-xl border border-forest-200 bg-white px-3 py-2 text-sm dark:border-forest-700 dark:bg-forest-950">
              <option value="">Generate SYNTHETIC demo dataset</option>
              {datasets.data?.filter((d) => d.status === "MAPPED" || d.source === "SYNTHETIC").map((d) => <option key={d.id} value={d.id}>#{d.id} {d.name} ({d.row_count} rows)</option>)}
            </select></label>
          <Button loading={busy} onClick={() => void train()}>Train models</Button>
        </div>
        {msg && <p role="status" className="mt-3 text-sm text-emerald-700">{msg}</p>}
        {err && <div className="mt-3"><ErrorBox error={err} /></div>}
        <p className="mt-3 text-xs text-slate-500">Local demo only: this endpoint has no authentication; do not expose it publicly.</p>
      </Card>

      {metrics.error ? <ErrorBox error={metrics.error} onRetry={metrics.reload} /> : metrics.loading ? <Spinner /> : !m?.trained || !m.metrics || !sel ? (
        <Card><Badge tone="amber">Not trained</Badge><p className="mt-2 text-sm text-slate-500">No model has been trained yet. Train on the synthetic demo dataset to explore the workflow.</p></Card>
      ) : (
        <>
          {m.disclaimer && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">⚠ {m.disclaimer}</p>}
          <Card className="mb-6">
            <CardTitle aside={<Badge tone="green">Selected: {m.metrics.selected} • v{m.model_version}</Badge>}>Model comparison (same test split)</CardTitle>
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-xs text-slate-500"><th className="py-1">Model</th><th>Accuracy</th><th>Precision (macro)</th><th>Recall (macro)</th><th>Macro-F1</th><th>CV macro-F1 (train)</th></tr></thead>
              <tbody>{Object.entries(m.metrics.candidates).map(([n, c]) => <tr key={n} className="border-t border-forest-100 dark:border-forest-800"><td className="py-2 font-semibold">{n}{n === m.metrics!.selected && " ✓"}</td><td>{pct(c.accuracy)}</td><td>{pct(c.precision_macro)}</td><td>{pct(c.recall_macro)}</td><td>{pct(c.f1_macro)}</td><td>{pct(c.cv_f1_macro_mean)} ± {pct(c.cv_f1_macro_std)}</td></tr>)}</tbody></table></div>
          </Card>
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <Card><CardTitle>Confusion matrix — {m.metrics.selected}</CardTitle>
              <table className="w-full text-center text-sm"><thead><tr><th className="text-xs text-slate-500">actual ↓ / predicted →</th>{sel.confusion_matrix.labels.map((l) => <th key={l} className="text-xs">{l}</th>)}</tr></thead>
                <tbody>{sel.confusion_matrix.matrix.map((row, i) => { const tot = row.reduce((a, b) => a + b, 0) || 1; return <tr key={i}><th className="text-left text-xs">{sel.confusion_matrix.labels[i]}</th>{row.map((v, j) => <td key={j} className="p-1"><div className="rounded-lg py-2 font-semibold" style={{ background: `rgba(34,160,107,${(i === j ? 0.15 : 0.05) + (v / tot) * 0.7})` }}>{v}</div></td>)}</tr>; })}</tbody></table></Card>
            <Card><CardTitle>Per-class results — {m.metrics.selected}</CardTitle>
              <table className="w-full text-left text-sm"><thead><tr className="text-xs text-slate-500"><th>Class</th><th>Precision</th><th>Recall</th><th>F1</th><th>Support</th></tr></thead>
                <tbody>{Object.entries(sel.per_class).map(([c, v]) => <tr key={c} className="border-t border-forest-100 dark:border-forest-800"><td className="py-2">{c}</td><td>{pct(v.precision)}</td><td>{pct(v.recall)}</td><td>{pct(v.f1)}</td><td>{v.support}</td></tr>)}</tbody></table></Card>
          </div>
          <Card className="mb-6"><CardTitle>Feature importance</CardTitle>
            <div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={Object.entries(m.metrics.feature_importance.values).map(([k, v]) => ({ k, v: Number(v.toFixed(4)) }))}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="k" fontSize={12} /><YAxis width={44} fontSize={12} /><Tooltip /><Bar dataKey="v" fill="#22a06b" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            <p className="text-xs text-slate-500">Method: {m.metrics.feature_importance.method}. Importance does not prove causality.</p></Card>
        </>)}

      <Card><CardTitle>Training runs</CardTitle>
        {!history.data?.length ? <p className="text-sm text-slate-500">No runs yet.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-xs text-slate-500"><th className="py-1">When</th><th>Algorithm</th><th>Dataset</th><th>Rows</th><th>Macro-F1</th><th>Active</th></tr></thead>
          <tbody>{history.data.map((h) => <tr key={h.model_version} className="border-t border-forest-100 dark:border-forest-800"><td className="py-2 text-xs">{fmtTime(h.trained_at)}</td><td>{h.algorithm}</td><td>{h.is_synthetic ? <Badge tone="amber">SYNTHETIC</Badge> : h.dataset_source}</td><td>{h.dataset_rows}</td><td>{pct(h.f1_macro)}</td><td>{h.is_active ? "✓" : ""}</td></tr>)}</tbody></table></div>}</Card>
    </>
  );
}
