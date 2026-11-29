import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../services/api";
import type { Features, IngestResponse } from "../types/api";

export type SimStatus = "stopped" | "connecting" | "running" | "paused" | "disconnected" | "error";
export type Scenario = "normal" | "drying" | "heating";
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const noise = (s: number) => (Math.random() - 0.5) * s;

/** Generates continuous (non-random-jump) SIMULATED readings and posts them to the backend with source=SIMULATION. */
export function useSimulator(intervalMs: number, onPosted: () => void) {
  const [status, setStatus] = useState<SimStatus>("stopped");
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [base, setBaseState] = useState<Features>({ soil_moisture: 55, temperature: 26, humidity: 60, light_intensity: 60 });
  const [last, setLast] = useState<IngestResponse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const vals = useRef<Features>({ ...base });
  const tickN = useRef(0);
  const baseRef = useRef(base); baseRef.current = base;
  const scRef = useRef(scenario); scRef.current = scenario;
  const statusRef = useRef(status); statusRef.current = status;

  const evolve = useCallback((): Features => {
    const v = vals.current, b = baseRef.current, sc = scRef.current;
    tickN.current += 1;
    let soil = v.soil_moisture + (b.soil_moisture - v.soil_moisture) * 0.08;
    let temp = v.temperature + (b.temperature - v.temperature) * 0.08;
    let hum = v.humidity + (b.humidity - v.humidity) * 0.08;
    if (sc === "drying") soil -= 1.1;
    if (sc === "heating") { temp += 0.6; hum -= 0.7; soil -= 0.25; }
    const light = b.light_intensity + 8 * Math.sin(tickN.current / 12);
    vals.current = {
      soil_moisture: clamp(soil + noise(0.8), 2, 100), temperature: clamp(temp + noise(0.3), 5, 50),
      humidity: clamp(hum + noise(1), 10, 100), light_intensity: clamp(light + noise(2), 0, 100),
    };
    return Object.fromEntries(Object.entries(vals.current).map(([k, x]) => [k, Math.round(x * 10) / 10])) as unknown as Features;
  }, []);

  const post = useCallback(async (f: Features) => {
    try {
      const r = await api.postReading({ ...f, device_id: "simulator-01", source: "SIMULATION" });
      setLast(r); setMessage(null); setStatus((s) => (s === "connecting" || s === "error" ? "running" : s)); onPosted();
    } catch (e) {
      setStatus("error"); setMessage(e instanceof ApiError ? e.message : "Unknown error");
    }
  }, [onPosted]);

  useEffect(() => {
    if (status !== "running" && status !== "connecting" && status !== "error") return;
    const id = setInterval(() => { if (statusRef.current !== "paused" && statusRef.current !== "disconnected") void post(evolve()); }, intervalMs);
    if (status === "connecting") void post(evolve());
    return () => clearInterval(id);
  }, [status, intervalMs, post, evolve]);

  return {
    status, scenario, base, last, message,
    start: () => { vals.current = { ...baseRef.current }; tickN.current = 0; setScenario("normal"); setStatus("connecting"); },
    pause: () => setStatus("paused"),
    resume: () => setStatus("running"),
    stop: () => { setStatus("stopped"); setScenario("normal"); setMessage(null); },
    setScenario, setBase: (k: keyof Features, v: number) => setBaseState((b) => ({ ...b, [k]: v })),
    toggleDisconnect: () => setStatus((s) => (s === "disconnected" ? "running" : s === "running" ? "disconnected" : s)),
    // Sends a deliberately impossible value to demonstrate backend validation (it must be REJECTED).
    sendAbnormal: async () => {
      try { await api.postReading({ ...vals.current, soil_moisture: 180, device_id: "simulator-01", source: "SIMULATION" }); setMessage("Unexpected: abnormal reading was accepted."); }
      catch (e) { setMessage(e instanceof ApiError ? `Abnormal reading rejected by backend: ${e.message}` : "Rejected"); }
    },
  };
}
