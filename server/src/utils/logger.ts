export type LogLevel = "INFO" | "WARN" | "ERROR";

const format = (level: LogLevel, message: string, meta?: Record<string, unknown>) => {
  const base = `[${new Date().toISOString()}] [${level}] ${message}`;
  if (!meta) {
    return base;
  }

  return `${base} ${JSON.stringify(meta)}`;
};

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => {
    console.log(format("INFO", message, meta));
  },
  warn: (message: string, meta?: Record<string, unknown>) => {
    console.warn(format("WARN", message, meta));
  },
  error: (message: string, meta?: Record<string, unknown>) => {
    console.error(format("ERROR", message, meta));
  }
};
