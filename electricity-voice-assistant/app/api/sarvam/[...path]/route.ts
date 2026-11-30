import { NextRequest, NextResponse } from "next/server";

/**
 * Official Sarvam Voice Agent app-runtime base URL and auth header,
 * verified from sarvam-conv-ai-sdk (default baseUrl) and
 * https://docs.sarvam.ai/voice-agents/deploy/sdks/web + API introduction.
 */
const SARVAM_APP_RUNTIME_BASE = "https://apps.sarvam.ai/api/app-runtime/";
const SARVAM_API_KEY_HEADER = "X-API-Key";

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  // Client auth is for this proxy; Sarvam uses X-API-Key only.
  "authorization",
  "cookie",
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
]);

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function missingApiKeyResponse(): NextResponse {
  return NextResponse.json(
    { error: "SARVAM_API_KEY is not configured on the server." },
    { status: 500 },
  );
}

function buildUpstreamUrl(pathSegments: string[], request: NextRequest): string {
  const path = pathSegments.map(encodeURIComponent).join("/");
  const base = SARVAM_APP_RUNTIME_BASE.endsWith("/")
    ? SARVAM_APP_RUNTIME_BASE
    : `${SARVAM_APP_RUNTIME_BASE}/`;
  const url = new URL(path, base);
  url.search = request.nextUrl.search;
  return url.toString();
}

function copyHeaders(
  source: Headers,
  blocked: Set<string>,
  extra?: HeadersInit,
): Headers {
  const headers = new Headers();
  source.forEach((value, key) => {
    if (blocked.has(key.toLowerCase())) return;
    if (key.toLowerCase() === SARVAM_API_KEY_HEADER.toLowerCase()) return;
    headers.set(key, value);
  });
  if (extra) {
    new Headers(extra).forEach((value, key) => {
      headers.set(key, value);
    });
  }
  return headers;
}

async function proxyRequest(
  request: NextRequest,
  context: RouteContext,
): Promise<Response> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  const { path } = await context.params;
  if (!path?.length) {
    return NextResponse.json({ error: "Missing path." }, { status: 400 });
  }

  const upstreamUrl = buildUpstreamUrl(path, request);
  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";

  const headers = copyHeaders(request.headers, HOP_BY_HOP_REQUEST_HEADERS, {
    [SARVAM_API_KEY_HEADER]: apiKey,
  });

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    // Never include env/secret details in the error body.
    return NextResponse.json(
      { error: "Failed to reach Sarvam app-runtime API." },
      { status: 500 },
    );
  }

  const responseHeaders = copyHeaders(
    upstream.headers,
    HOP_BY_HOP_RESPONSE_HEADERS,
  );

  // Pass through the upstream body stream so SSE/chunked responses keep working.
  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}
