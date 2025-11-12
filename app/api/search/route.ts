import { NextResponse } from "next/server";

export const dynamic = "force-dynamic"; // avoid static caching

const TMDB = "https://api.themoviedb.org/3";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("query") || "").trim();

    if (!process.env.TMDB_API_KEY) {
      console.error("TMDB_API_KEY missing (check .env.local and restart dev server)");
      return NextResponse.json({ error: "Server not configured" }, { status: 500 });
    }

    if (!q) {
      return NextResponse.json({ error: "Missing query" }, { status: 400 });
    }

    const url = new URL(`${TMDB}/search/movie`);
    url.searchParams.set("api_key", process.env.TMDB_API_KEY);
    url.searchParams.set("query", q);
    url.searchParams.set("include_adult", "false");

    const r = await fetch(url.toString(), { cache: "no-store" });
    if (!r.ok) {
      const text = await r.text();
      console.error("TMDB search failed", r.status, text);
      return NextResponse.json({ error: "TMDB search failed" }, { status: r.status });
    }
    const data = await r.json();
    const results = (data.results || []).map((m: any) => ({
      id: m.id,
      title: m.title,
      poster_path: m.poster_path,
      vote_average: m.vote_average,
      vote_count: m.vote_count,
      release_date: m.release_date,
    }));

    return NextResponse.json({ results });
  } catch (e: any) {
    console.error("SEARCH route error:", e);
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
