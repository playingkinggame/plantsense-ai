import { Download, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, Button, Card, CardTitle, ErrorBox, classTone } from "../components/ui";
import { ApiError, api, downloadPredictionsCsv } from "../services/api";
import type { BatchResponse, MappingResponse, UploadResponse } from "../types/api";

const TARGETS = ["soil_moisture", "temperature", "humidity", "light_intensity", "label"] as const;

export default function UploadWizard({ onChanged }: { onChanged?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [up, setUp] = useState<UploadResponse | null>(null);
  const [map, setMap] = useState<Record<string, string>>({});
  const [mapped, setMapped] = useState<MappingResponse | null>(null);
  const [batch, setBatch] = useState<BatchResponse | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const wrap = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setErr(null);
    try { await fn(); } catch (e) { setErr(e instanceof ApiError ? e : new ApiError(0, "UNKNOWN", "Unexpected error")); } finally { setBusy(null); }
  };
  const handleFile = (f: File | undefined) => f && wrap("Uploading", async () => {
    setMapped(null); setBatch(null); setNote(null);
    const r = await api.upload(f); setUp(r);
    setMap(Object.fromEntries(Object.entries(r.suggested_mapping).filter(([, v]) => v).map(([k, v]) => [k, v as string])));
    onChanged?.();
  });
  const complete = ["soil_moisture", "temperature", "humidity", "light_intensity"].every((k) => map[k]);

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>1 · Upload a dataset</CardTitle>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); }}
          className={`flex flex-col items-center rounded-2xl border-2 border-dashed p-8 text-center transition ${drag ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-forest-200 dark:border-forest-700"}`}>
          <UploadCloud className="mb-2 h-8 w-8 text-emerald-600" aria-hidden />
          <p className="text-sm">Drag & drop a <strong>CSV, XLSX or JSON</strong> file here (max 5 MB)</p>
          <Button className="mt-3" variant="ghost" loading={busy === "Uploading"} onClick={() => input.current?.click()}>Choose file</Button>
          <input ref={input} type="file" accept=".csv,.xlsx,.json" hidden aria-label="Dataset file" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </Card>
      {err && <ErrorBox error={err} />}

      {up && (
        <Card>
          <CardTitle>2 · Preview & column mapping ({up.rows} rows)</CardTitle>
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{up.columns.map((c) => <th key={c} className="px-2 py-1 font-semibold">{c}</th>)}</tr></thead>
            <tbody>{up.preview.slice(0, 5).map((r, i) => <tr key={i} className="border-t border-forest-100 dark:border-forest-800">{up.columns.map((c) => <td key={c} className="px-2 py-1">{String(r[c] ?? "")}</td>)}</tr>)}</tbody></table></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{TARGETS.map((t) => (
            <label key={t} className="text-xs font-medium">{t.replace("_", " ")}{t === "label" ? " (optional)" : " *"}
              <select className="mt-1 w-full rounded-xl border border-forest-200 bg-white px-2 py-2 text-sm dark:border-forest-700 dark:bg-forest-950" value={map[t] ?? ""} onChange={(e) => setMap({ ...map, [t]: e.target.value })}>
                <option value="">— none —</option>{up.columns.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>))}</div>
          <Button className="mt-4" disabled={!complete} loading={busy === "Validating"} onClick={() => void wrap("Validating", async () => { setMapped(await api.mapDataset(up.dataset_id, map as never)); onChanged?.(); })}>Confirm mapping & validate</Button>
        </Card>)}

      {mapped && (
        <Card>
          <CardTitle>3 · Validation report</CardTitle>
          <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <div><p className="text-xs text-slate-500">Valid rows</p><p className="text-xl font-bold text-emerald-700">{mapped.report.valid_rows}</p></div>
            <div><p className="text-xs text-slate-500">Invalid rows</p><p className="text-xl font-bold text-red-600">{mapped.report.invalid_rows}</p></div>
            <div><p className="text-xs text-slate-500">Duplicates (kept)</p><p className="text-xl font-bold">{mapped.report.duplicate_rows}</p></div>
            <div><p className="text-xs text-slate-500">Total rows</p><p className="text-xl font-bold">{mapped.report.total_rows}</p></div></div>
          <p className="mt-2 text-xs text-slate-500">Missing values: {Object.entries(mapped.report.missing_values).map(([k, v]) => `${k} ${v}`).join(", ")} • Out of range: {Object.entries(mapped.report.out_of_range).map(([k, v]) => `${k} ${v}`).join(", ")}</p>
          {mapped.report.has_labels && <p className="mt-2 text-xs">Class distribution: {Object.entries(mapped.report.class_distribution).map(([k, v]) => `${k}: ${v}`).join(" • ")}</p>}
          {!mapped.can_train && <p className="mt-2 text-xs text-amber-700">Training needs a mapped label column and at least 90 valid rows (20 per class).</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button loading={busy === "Analyzing"} disabled={!mapped.can_analyze} onClick={() => void wrap("Analyzing", async () => { setBatch(await api.analyzeDataset(mapped.dataset_id)); })}>Analyze with trained model</Button>
            <Button variant="ghost" loading={busy === "Training"} disabled={!mapped.can_train} onClick={() => { if (confirm("Train a new model on this dataset? It will become the active model.")) void wrap("Training", async () => { const r = await api.train(mapped.dataset_id); setNote(`Trained ${r.summary.algorithm} (macro-F1 ${(r.summary.f1_macro * 100).toFixed(1)}% on a held-out split). See the ML Laboratory.`); onChanged?.(); }); }}>Train model on this dataset</Button>
            <a href={api.downloadUrl(mapped.dataset_id)} className="inline-flex items-center gap-2 rounded-xl border border-forest-200 px-4 py-2 text-sm font-semibold dark:border-forest-700"><Download className="h-4 w-4" aria-hidden />Cleaned data</a>
          </div>
          {note && <p role="status" className="mt-3 text-sm text-emerald-700">{note}</p>}
        </Card>)}

      {batch && (
        <Card>
          <CardTitle aside={<Button variant="ghost" onClick={() => void wrap("Downloading", () => downloadPredictionsCsv(mapped!.dataset_id))}><Download className="h-4 w-4" aria-hidden />Download CSV</Button>}>4 · Batch results</CardTitle>
          <p className="mb-2 text-sm">Processed {batch.processed} of {batch.total} • failed {batch.failed} • model v{batch.model_version}{batch.trained_on_synthetic && <span className="ml-2"><Badge tone="amber">Synthetic-trained</Badge></span>}</p>
          <div className="max-h-72 overflow-auto"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-white dark:bg-forest-900"><tr><th className="px-2 py-1">#</th><th>Soil</th><th>Temp</th><th>Hum</th><th>Light</th><th>Prediction</th><th>Confidence*</th></tr></thead>
            <tbody>{batch.results.slice(0, 100).map((r, i) => <tr key={i} className="border-t border-forest-100 dark:border-forest-800"><td className="px-2 py-1">{i + 1}</td><td>{r.soil_moisture}</td><td>{r.temperature}</td><td>{r.humidity}</td><td>{r.light_intensity}</td><td><Badge tone={classTone(r.predicted_class)}>{r.predicted_class}</Badge></td><td>{r.confidence === null ? "—" : `${(r.confidence * 100).toFixed(0)}%`}</td></tr>)}</tbody></table></div>
          <p className="mt-2 text-xs text-slate-500">*{batch.probability_note} Showing the first 100 rows; the CSV has all rows. Predictions are not ground-truth labels.</p>
        </Card>)}
    </div>
  );
}
