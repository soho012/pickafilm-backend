import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const TMDB = "https://api.themoviedb.org/3";

async function getDetails(id: number) {
  const url = new URL(`${TMDB}/movie/${id}`);
  url.searchParams.set("api_key", process.env.TMDB_API_KEY!);
  url.searchParams.set("append_to_response", "release_dates");
  const r = await fetch(url.toString(), { cache: "no-store" });
  if (!r.ok) throw new Error(`TMDB details failed (${r.status})`);
  return r.json();
}

export async function POST(req: Request) {
  try {
    if (!process.env.TMDB_API_KEY) {
      console.error("TMDB_API_KEY missing");
      return NextResponse.json({ error: "Server not configured" }, { status: 500 });
    }

    const body = await req.json();
    const pool: number[] = body?.pool || [];
    const startIndex: number = Number(body?.index ?? 0);
    const skipped: number[] = body?.skipped || [];

    if (!Array.isArray(pool) || pool.length === 0) {
      return NextResponse.json({ error: "Empty pool" }, { status: 400 });
    }

    const skippedSet = new Set(skipped);
    let i = Math.max(0, startIndex + 1);
    while (i < pool.length && skippedSet.has(pool[i])) i++;

    if (i >= pool.length) {
      return NextResponse.json({ error: "No more suggestions" }, { status: 404 });
    }

    const details = await getDetails(pool[i]);
    return NextResponse.json({ current: details, index: i });
  } catch (e: any) {
    console.error("NEXT route error:", e);
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
