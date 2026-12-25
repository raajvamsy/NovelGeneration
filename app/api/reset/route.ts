import { getCtx, fail } from '@/lib/ctx';
import { resetPlayer } from '@/lib/game';
export async function POST(req: Request) {
  try { await resetPlayer(await getCtx(req)); return Response.json({ ok: true }); } catch (e) { return fail(e); }
}
