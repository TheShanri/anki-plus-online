import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/* Keeps the Supabase project awake (owner 2026-12-25: "the supabase server keeps pausing"). A Free project is paused after
 * about a week with too little database activity (over the breaks, when nobody studies). Vercel Cron calls this three
 * times a day (vercel.json: Hobby allows each cron job once a day, so three jobs at different hours), and each call makes
 * a few small real reads. When CRON_SECRET is set, only Vercel's own calls (Authorization: Bearer <secret>) are served.
 * Nothing is returned but whether the reads worked. */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  const sb = createAdminClient();
  if (!sb) return NextResponse.json({ ok: false, error: "not configured" }, { status: 500 });
  const reads = await Promise.all([
    sb.from("courses").select("id", { head: true, count: "exact" }),
    sb.from("topics").select("id", { head: true, count: "exact" }),
    sb.from("cards").select("id").limit(1),
  ]);
  const failed = reads.filter((r) => r.error).length;
  return NextResponse.json({ ok: failed === 0, reads: reads.length, failed, at: new Date().toISOString() }, { status: failed ? 502 : 200, headers: { "cache-control": "no-store" } });
}
