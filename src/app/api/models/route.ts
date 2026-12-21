import { NextRequest } from "next/server";
import { INVALID_BACKEND_URL, resolveBackendUrl } from "@/lib/backend";

interface UpstreamModel {
  id?: unknown;
  status?: { value?: unknown; failed?: unknown };
}

/**
 * List the models on the user's server. With `load`, first ask the server to
 * load that model. Loading takes up to a few minutes, so the call returns right
 * away and the client polls this route for the status.
 */
export async function POST(req: NextRequest) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const { apiUrl, apiKey = "", load } = body ?? {};
  const baseUrl = resolveBackendUrl(apiUrl);
  if (!baseUrl) {
    return Response.json({ error: INVALID_BACKEND_URL }, { status: 400 });
  }

  const call = (url: string, init?: RequestInit) =>
    fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "ngrok-skip-browser-warning": "true",
      },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

  try {
    if (typeof load === "string") {
      const res = await call(`${baseUrl.replace(/\/v1$/, "")}/models/load`, {
        method: "POST",
        body: JSON.stringify({ model: load }),
      });
      // A model that is already loaded or loading also answers with an error,
      // so the listing below decides what really happened.
      await res.body?.cancel();
    }

    const res = await call(`${baseUrl}/models`);
    if (res.status === 401 || res.status === 403) {
      return Response.json(
        { error: "API key rejected" },
        { status: 401 },
      );
    }
    if (!res.ok) throw new Error(`status ${res.status}`);

    const { data } = (await res.json()) as { data?: UpstreamModel[] };
    if (!Array.isArray(data)) throw new Error("unexpected response");

    // Servers that hold a single model report no status: it is always loaded.
    const models = data
      .filter((m) => typeof m.id === "string")
      .map((m) => ({
        id: m.id,
        status: m.status?.failed ? "failed" : (m.status?.value ?? "loaded"),
      }));
    return Response.json({ models });
  } catch {
    return Response.json(
      {
        error: "Notebook unreachable",
      },
      { status: 502 },
    );
  }
}
