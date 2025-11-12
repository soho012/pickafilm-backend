import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const TMDB = "https://api.themoviedb.org/3";

function scoreMovie(m: any) {
  const avg = Number(m.vote_average || 0);
  const cnt = Number(m.vote_count || 0);
  const pop = Number(m.popularity || 0);
  const vol = Math.log10(1 + cnt);
  return avg * (1 + vol) + pop / 100;
}

async function getRecommendations(id: number) {
  const url = new URL(`${TMDB}/movie/${id}/recommendations`);
  url.searchParams.set("api_key", process.env.TMDB_API_KEY!);
  const r = await fetch(url.toString(), { cache: "no-store" });
  if (!r.ok) throw new Error(`TMDB recommendations failed (${r.status})`);
  const data = await r.json();
  return data.results || [];
}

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
    const seeds: number[] = body?.seeds;

    if (!Array.isArray(seeds) || seeds.length < 3) {
      return NextResponse.json({ error: "Provide 3–5 seed IDs" }, { status: 400 });
    }

    const seedSet = new Set(seeds);
    const poolMap = new Map<number, any>();

    for (const seedId of seeds) {
      const recs = await getRecommendations(seedId);
      for (const m of recs) {
        if (seedSet.has(m.id)) continue;
        const prev = poolMap.get(m.id);
        if (!prev || scoreMovie(m) > scoreMovie(prev)) poolMap.set(m.id, m);
      }
    }

    const pool = [...poolMap.values()].sort((a, b) => scoreMovie(b) - scoreMovie(a));
    if (pool.length === 0) return NextResponse.json({ current: null, pool: [], index: -1 });

    const top = pool[0];
    const details = await getDetails(top.id);

    return NextResponse.json({
      current: details,
      pool: pool.map((m) => m.id),
      index: 0,
    });
  } catch (e: any) {
    console.error("RECOMMEND route error:", e);
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
