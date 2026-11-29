import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../services/api";

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = [], pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const run = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try { setData(await fnRef.current()); setError(null); }
    catch (e) { setError(e instanceof ApiError ? e : new ApiError(0, "UNKNOWN", String(e))); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void run(); }, deps);
  useEffect(() => {
    if (!pollMs) return;
    const id = setInterval(() => void run(true), pollMs);
    return () => clearInterval(id);
  }, [pollMs, run]);
  return { data, error, loading, reload: () => run() };
}
