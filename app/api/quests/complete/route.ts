import { getCtx, fail } from '@/lib/ctx';
import { completeQuest } from '@/lib/game';
export async function POST(req: Request) {
  try {
    const ctx = await getCtx(req);
    const body = await req.json();
    return Response.json(await completeQuest(ctx, Number(body.id), body.note ? String(body.note) : undefined, body.minutes ? Number(body.minutes) : undefined));
  } catch (e) { return fail(e); }
}
