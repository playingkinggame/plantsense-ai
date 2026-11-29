export type Source = "MANUAL" | "ESP32" | "SIMULATION" | "UPLOAD";
export type PlantClass = "Healthy" | "Water Stress" | "Heat Stress";
export const CLASSES: PlantClass[] = ["Healthy", "Water Stress", "Heat Stress"];

export interface Features { soil_moisture: number; temperature: number; humidity: number; light_intensity: number }
export interface Reading extends Features { id: number; device_id: string; source: Source; recorded_at: string; received_at: string }
export interface Prediction {
  predicted_class: PlantClass; probabilities: Record<string, number> | null; confidence: number | null;
  probability_note: string | null; model_version: string; model_algorithm: string; trained_on_synthetic: boolean;
  interpretation: string; warnings: string[]; input: Features; timestamp: string; source: Source;
}
export interface PredictionRecord { id: number; reading_id: number | null; source: Source; predicted_class: PlantClass; probabilities: Record<string, number> | null; model_version: string; created_at: string }
export interface DeviceStatus { state: "NOT_CONNECTED" | "ONLINE" | "OFFLINE"; last_seen: string | null; device_id: string | null; note?: string }
export interface StatusResponse {
  app: string; version: string; database: string; device: DeviceStatus;
  model: { trained: boolean; version: string | null; algorithm: string | null; is_synthetic: boolean | null };
  counts: { readings: number; predictions: number; open_alerts: number };
  validation_status: { hardware_validated: boolean; scientifically_validated: boolean };
}
export interface LatestResponse { reading: Reading | null; prediction: PredictionRecord | null }
export interface HistoryResponse { total: number; limit: number; offset: number; items: Reading[] }
export interface IngestResponse { reading: Reading; prediction: Prediction | null; model_available: boolean; alerts_created: number }
export interface Alert { id: number; category: "THRESHOLD" | "ML_PREDICTION" | "HARDWARE"; code: string; severity: string; message: string; source: Source; reading_id: number | null; acknowledged: boolean; created_at: string }
export interface AppSettings { soil_moisture_low: number; temperature_high: number; humidity_low: number; refresh_interval_s: number; device_offline_after_s: number; theme: "light" | "dark" | "system"; email_notifications: boolean; sms_notifications: boolean }
export interface ClassMetrics { precision: number; recall: number; f1: number; support: number }
export interface CandidateMetrics {
  accuracy: number; precision_macro: number; recall_macro: number; f1_macro: number; cv_f1_macro_mean: number; cv_f1_macro_std: number;
  per_class: Record<string, ClassMetrics>; confusion_matrix: { labels: string[]; matrix: number[][] };
}
export interface ModelMetrics {
  trained: boolean; message?: string; model_version?: string; disclaimer?: string;
  metrics?: { selected: string; candidates: Record<string, CandidateMetrics>; feature_importance: { method: string; values: Record<string, number> } };
}
export interface ModelStatus { trained: boolean; message?: string; active: null | { model_version: string; algorithm: string; dataset_source: string; dataset_rows: number; is_synthetic: boolean; trained_at: string; disclaimer: string } }
export interface TrainingSummary { model_version: string; algorithm: string; is_active: boolean; trained_at: string; dataset_source: string; dataset_rows: number; is_synthetic: boolean; f1_macro: number; disclaimer: string }
export interface DatasetItem { id: number; name: string; source: string; is_synthetic: boolean; row_count: number; status?: string | null; created_at: string }
export interface Mapping { soil_moisture: string; temperature: string; humidity: string; light_intensity: string; label?: string | null }
export interface UploadResponse { dataset_id: number; rows: number; columns: string[]; suggested_mapping: Record<string, string | null>; preview: Record<string, unknown>[] }
export interface DataReport { total_rows: number; valid_rows: number; invalid_rows: number; duplicate_rows: number; missing_values: Record<string, number>; out_of_range: Record<string, number>; class_distribution: Record<string, number>; has_labels?: boolean; unknown_label_values?: string[] }
export interface MappingResponse { dataset_id: number; report: DataReport; can_train: boolean; can_analyze: boolean }
export interface BatchResponse { total: number; processed: number; failed: number; model_version: string; trained_on_synthetic: boolean; probability_note: string; results: (Features & { predicted_class: PlantClass; confidence: number | null })[]; truncated?: boolean }
