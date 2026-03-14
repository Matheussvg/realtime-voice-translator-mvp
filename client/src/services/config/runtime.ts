const privateHostPattern =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)$/;

const isPrivateHost = (hostName: string): boolean => privateHostPattern.test(hostName);

const parseHostName = (urlValue: string): string | null => {
  try {
    return new URL(urlValue).hostname;
  } catch {
    return null;
  }
};

export const resolveServerUrl = (): string => {
  const envUrl = import.meta.env.VITE_SERVER_URL?.trim();

  if (typeof window === "undefined") {
    return envUrl || "http://localhost:4000";
  }

  if (!envUrl) {
    return window.location.origin;
  }

  const envHost = parseHostName(envUrl);
  const pageHost = window.location.hostname;

  if (envHost && isPrivateHost(envHost) && !isPrivateHost(pageHost)) {
    return window.location.origin;
  }

  return envUrl;
};
