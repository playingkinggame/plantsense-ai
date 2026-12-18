import { Count } from "./fx";
import { Info } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, CardTitle, classTone } from "../components/ui";
import { ApiError, api } from "../services/api";
import type { Features, Prediction } from "../types/api";
import { FIELD_META, validateField } from "../utils/limits";

const KEYS = Object.keys(FIELD_META) as (keyof Features)[];
const EMPTY: Record<keyof Features, string> = { soil_moisture: "", temperature: "", humidity: "", light_intensity: "" };

export default function ManualForm() {
  const [vals, setVals] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Features, string>>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Prediction | null>(null);
  const [apiErr, setApiErr] = useState<ApiError | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    KEYS.forEach((k) => { const m = validateField(k, vals[k]); if (m) errs[k] = m; });
    setErrors(errs); setResult(null); setApiErr(null);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { setResult(await api.predict(Object.fromEntries(KEYS.map((k) => [k, Number(vals[k])])) as unknown as Features)); }
    catch (err) { setApiErr(err instanceof ApiError ? err : new ApiError(0, "UNKNOWN", "Unexpected error")); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardTitle>Enter sensor readings</CardTitle>
        <form onSubmit={submit} noValidate className="grid gap-4">
          {KEYS.map((k) => (
            <div key={k}>
              <label htmlFor={k} className="flex items-center gap-1 text-sm font-medium">{FIELD_META[k].label} <span className="text-slate-500">({FIELD_META[k].unit})</span>
                <span title={FIELD_META[k].hint} className="cursor-help text-slate-400"><Info className="h-3.5 w-3.5" aria-label={FIELD_META[k].hint} /></span></label>
              <input id={k} inputMode="decimal" value={vals[k]} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} aria-invalid={!!errors[k]} aria-describedby={`${k}-err`}
                className="mt-1 w-full rounded-xl border border-forest-200 bg-white px-3 py-2 text-sm dark:border-forest-700 dark:bg-forest-950" />
              <p id={`${k}-err`} className="mt-1 min-h-[1rem] text-xs text-red-600">{errors[k]}</p>
            </div>))}
          <div className="flex gap-2"><Button type="submit" loading={busy}>Analyze Plant</Button>
            <Button type="button" variant="ghost" onClick={() => { setVals(EMPTY); setErrors({}); setResult(null); setApiErr(null); }}>Reset</Button></div>
        </form>
      </Card>
      <Card>
        <CardTitle>Result</CardTitle>
        {!result && !apiErr && <p className="text-sm text-slate-500">Your result will appear here. The server validates inputs again and uses the saved ML pipeline.</p>}
        {apiErr?.code === "MODEL_NOT_TRAINED" && <div role="alert" className="text-sm"><Badge tone="amber">ML model not trained yet</Badge><p className="mt-2">Train a model first in the <Link className="font-semibold text-emerald-700 underline" to="/app/ml">ML Laboratory</Link>. No prediction is made without a trained model.</p></div>}
        {apiErr && apiErr.code !== "MODEL_NOT_TRAINED" && <p role="alert" className="text-sm text-red-700">{apiErr.message}</p>}
        {result && (
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Badge tone={classTone(result.predicted_class)}>{result.predicted_class}</Badge><span className="text-xs text-slate-500">model {result.model_algorithm} • v{result.model_version}</span></div>
            <p>{result.interpretation}</p>
            {result.probabilities && <div><p className="mb-1 text-xs font-semibold text-slate-500">Model-estimated probabilities (not necessarily calibrated)</p>
              {Object.entries(result.probabilities).map(([c, p]) => <div key={c} className="mb-1 grid grid-cols-[6rem_1fr_3rem] items-center gap-2 text-xs"><span>{c}</span><div className="h-2 rounded bg-slate-200 dark:bg-forest-800"><div className="h-2 rounded bg-emerald-500" style={{ width: `${p * 100}%` }} /></div><span><Count to={Math.round(p * 100)} suffix="%" /></span></div>)}</div>}
            {result.warnings.map((w) => <p key={w} className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">⚠ {w}</p>)}
            <p className="text-xs text-slate-500">Saved to history as a MANUAL reading.</p>
          </div>)}
      </Card>
    </div>
  );
}
