import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

const FASTAPI_URL = process.env.FASTAPI_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const ALLOWED_TOP_SEGMENTS = new Set(["auth", "admin", "groups", "projects", "dashboard", "workspace"]);

async function proxyToFastApi(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await auth();
  if (!session?.accessToken) {
    return NextResponse.json({ detail: "Authentication required." }, { status: 401 });
  }

  const { path } = await context.params;
  if (!path.length || !ALLOWED_TOP_SEGMENTS.has(path[0])) {
    return NextResponse.json({ detail: "Unknown backend route." }, { status: 404 });
  }

  const targetUrl = new URL(`${FASTAPI_URL}/api/v1/${path.join("/")}`);
  targetUrl.search = request.nextUrl.search;

  const headers = new Headers();
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  const hasBody = !["GET", "HEAD"].includes(request.method.toUpperCase());
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });
    if (upstream.status === 204) {
      return new NextResponse(null, { status: 204 });
    }
    const upstreamType = upstream.headers.get("content-type") ?? "application/json";
    if (upstreamType.includes("application/pdf") || upstreamType.includes("application/octet-stream")) {
      const buf = await upstream.arrayBuffer();
      const outHeaders = new Headers({ "Content-Type": upstreamType });
      const disp = upstream.headers.get("content-disposition");
      if (disp) outHeaders.set("Content-Disposition", disp);
      return new NextResponse(buf, { status: upstream.status, headers: outHeaders });
    }
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: {
        "Content-Type": upstreamType,
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "FastAPI backend is unreachable on port 8000." },
      { status: 502 }
    );
  }
}

export const GET = proxyToFastApi;
export const POST = proxyToFastApi;
export const PUT = proxyToFastApi;
export const PATCH = proxyToFastApi;
export const DELETE = proxyToFastApi;
