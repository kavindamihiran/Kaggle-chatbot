/**
 * Hosts the proxy may call. The backend URL comes from the caller, so an open
 * proxy could be pointed at addresses only the server can reach.
 */
const TUNNEL_DOMAINS = [
  "ngrok-free.app",
  "ngrok-free.dev",
  "ngrok.app",
  "ngrok.dev",
  "ngrok.io",
  "trycloudflare.com",
];

/** Extra hosts chosen by whoever runs the deployment, comma separated. */
function configuredHosts() {
  return (process.env.ALLOWED_API_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Turn the URL a user pasted into the `/v1` base URL of their model server.
 * Returns null when the URL is malformed or its host is not allowed.
 */
export function resolveBackendUrl(input: unknown): string | null {
  if (typeof input !== "string") return null;

  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  const isTunnel =
    url.protocol === "https:" &&
    !url.port &&
    TUNNEL_DOMAINS.some((domain) => url.hostname.endsWith(`.${domain}`));
  const isConfigured =
    /^https?:$/.test(url.protocol) && configuredHosts().includes(url.hostname);
  if (!isTunnel && !isConfigured) return null;

  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path.endsWith("/v1") ? path : `${path}/v1`}`;
}

export const INVALID_BACKEND_URL =
  "That URL is not an allowed model server. Paste the https ngrok URL from your notebook. To use another host, add it to ALLOWED_API_HOSTS on the server.";
