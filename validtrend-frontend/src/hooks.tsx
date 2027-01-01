import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, messageOf } from "./api.ts";
import type { Meta } from "./types.ts";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === "ValidTrend" ? title : `${title} · ValidTrend`;
  }, [title]);
}

interface Loaded<T> {
  data?: T;
  error?: string;
  /** The address the data belongs to. */
  path?: string;
}

/** Loads JSON and keeps the last result on screen while the next one loads. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<Loaded<T>>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => setState({ data, path }),
      (error) => {
        if (!controller.signal.aborted) setState({ error: messageOf(error), path });
      },
    );
    return () => controller.abort();
  }, [path, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback(
    (change: (data: T) => T) => setState((now) => (now.data === undefined ? now : { ...now, data: change(now.data) })),
    [],
  );
  return { ...state, loading: state.path !== path, reload, setData };
}

const MetaContext = createContext<Meta | undefined>(undefined);
const ToastContext = createContext<(message: string) => void>(() => {});
export const useMeta = () => useContext(MetaContext);
/** Shows a short message that screen readers also hear. */
export const useToast = () => useContext(ToastContext);

export function Providers({ children }: { children: ReactNode }) {
  const { data } = useApi<Meta>("/meta");
  const [message, setMessage] = useState("");
  const timer = useRef<number>(undefined);
  const toast = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setMessage(text);
    timer.current = window.setTimeout(() => setMessage(""), 5000);
  }, []);
  return (
    <MetaContext value={data}>
      <ToastContext value={toast}>{children}</ToastContext>
      <div role="status" className="toast" data-open={Boolean(message)}>{message}</div>
    </MetaContext>
  );
}

/** Runs an action once at a time and reports any failure. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  return [run, busy] as const;
}

export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
