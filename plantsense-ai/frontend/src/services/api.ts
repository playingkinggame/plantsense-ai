import type * as T from "../types/api";

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number; code: string; details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message); this.status = status; this.code = code; this.details = details;
  }
}

async function req<R>(path: string, init?: RequestInit): Promise<R> {
  let res: Response;
  try { res = await fetch(`${BASE}/api${path}`, init); }
  catch { throw new ApiError(0, "BACKEND_OFFLINE", "Cannot reach the backend. Is it running on " + BASE + "?"); }
  if (!res.ok) {
    let body: { error?: { code: string; message: string; details?: unknown } } = {};
    try { body = await res.json(); } catch { /* non-JSON error */ }
    throw new ApiError(res.status, body.error?.code ?? "HTTP_ERROR", body.error?.message ?? `Request failed (${res.status})`, body.error?.details);
  }
  const ct = res.headers.get("content-type") ?? "";
  return (ct.includes("json") ? res.json() : res.text()) as Promise<R>;
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== "" && p.set(k, String(v)));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const api = {
  baseUrl: BASE,
  status: () => req<T.StatusResponse>("/status"),
  latest: (source?: T.Source) => req<T.LatestResponse>(`/sensors/latest${qs({ source })}`),
  history: (p: { source?: T.Source; since?: string; limit?: number; offset?: number } = {}) => req<T.HistoryResponse>(`/sensors/history${qs(p)}`),
  postReading: (r: T.Features & { device_id: string; source: "ESP32" | "SIMULATION" }) => req<T.IngestResponse>("/sensors/readings", json("POST", r)),
  predict: (f: T.Features) => req<T.Prediction>("/predict", json("POST", { ...f, source: "MANUAL", save_reading: true })),
  predictions: (limit = 200) => req<T.PredictionRecord[]>(`/predictions${qs({ limit })}`),
  modelStatus: () => req<T.ModelStatus>("/model/status"),
  modelMetrics: () => req<T.ModelMetrics>("/model/metrics"),
  modelHistory: () => req<T.TrainingSummary[]>("/model/history"),
  train: (dataset_id?: number) => req<{ summary: T.TrainingSummary }>("/model/train", json("POST", { dataset_id: dataset_id ?? null })),
  datasets: () => req<T.DatasetItem[]>("/datasets"),
  upload: (file: File) => { const fd = new FormData(); fd.append("file", file); return req<T.UploadResponse>("/datasets/upload", { method: "POST", body: fd }); },
  mapDataset: (id: number, m: T.Mapping) => req<T.MappingResponse>(`/datasets/${id}/mapping`, json("POST", m)),
  analyzeDataset: (id: number) => req<T.BatchResponse>(`/datasets/${id}/predict`, { method: "POST" }),
  downloadUrl: (id: number) => `${BASE}/api/datasets/${id}/download`,
  predictionsCsvUrl: (id: number) => `${BASE}/api/datasets/${id}/predict?format=csv`,
  alerts: (p: { acknowledged?: boolean; limit?: number } = {}) => req<T.Alert[]>(`/alerts${qs({ acknowledged: p.acknowledged === undefined ? undefined : String(p.acknowledged), limit: p.limit })}`),
  ackAlert: (id: number, acknowledged: boolean) => req<T.Alert>(`/alerts/${id}`, json("PATCH", { acknowledged })),
  settings: () => req<T.AppSettings>("/settings"),
  saveSettings: (s: Partial<T.AppSettings>) => req<T.AppSettings>("/settings", json("PUT", s)),
};

/** Download a POST-generated CSV (predictions) as a file. */
export async function downloadPredictionsCsv(id: number) {
  const res = await fetch(api.predictionsCsvUrl(id), { method: "POST" });
  if (!res.ok) throw new ApiError(res.status, "DOWNLOAD_FAILED", "Could not download results.");
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `predictions_${id}.csv`; a.click();
  URL.revokeObjectURL(a.href);
}
