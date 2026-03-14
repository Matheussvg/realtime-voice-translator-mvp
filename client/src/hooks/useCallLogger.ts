import { useCallback, useMemo, useState } from "react";
import type { CallLogEntry } from "../types/call";

export const useCallLogger = () => {
  const [logs, setLogs] = useState<CallLogEntry[]>([]);

  const addLog = useCallback((message: string) => {
    const now = new Date();
    const entry: CallLogEntry = {
      id: `${now.getTime()}-${Math.random().toString(16).slice(2)}`,
      timestamp: now.toLocaleTimeString(),
      message
    };

    setLogs((previous) => [entry, ...previous].slice(0, 40));
  }, []);

  const lastLog = useMemo(() => logs[0], [logs]);

  return { logs, addLog, lastLog };
};
