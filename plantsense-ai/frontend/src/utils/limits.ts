import type { Features } from "../types/api";
// Must match backend/app/ml/constants.py
export const BOUNDS: Record<keyof Features, [number, number]> = {
  soil_moisture: [0, 100], temperature: [-10, 60], humidity: [0, 100], light_intensity: [0, 100],
};
export const FIELD_META: Record<keyof Features, { label: string; unit: string; hint: string }> = {
  soil_moisture: { label: "Soil moisture", unit: "%", hint: "Volumetric moisture from the capacitive sensor, 0 (dry) to 100 (saturated)." },
  temperature: { label: "Temperature", unit: "°C", hint: "Air temperature near the plant (DHT22), -10 to 60 °C." },
  humidity: { label: "Relative humidity", unit: "%", hint: "Relative humidity of the air, 0–100 %." },
  light_intensity: { label: "Light intensity", unit: "% (relative)", hint: "Relative light index 0–100 from the LDR. This is NOT lux unless you calibrated it." },
};
export function validateField(key: keyof Features, raw: string): string | null {
  if (raw.trim() === "") return "Required";
  const n = Number(raw);
  if (!Number.isFinite(n)) return "Enter a number";
  const [lo, hi] = BOUNDS[key];
  if (n < lo || n > hi) return `Must be between ${lo} and ${hi}`;
  return null;
}
