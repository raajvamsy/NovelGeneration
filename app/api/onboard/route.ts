import { getCtx, fail } from '@/lib/ctx';
import { onboard, getState } from '@/lib/game';
export async function POST(req: Request) {
  try {
    const ctx = await getCtx(req);
    const body = await req.json();
    const picks = Array.isArray(body.picks) ? body.picks.map(String) : [];
    if (picks.length < 1) throw new Error('Pick at least one habit');
    await onboard(ctx, String(body.name || ''), picks);
    return Response.json(await getState(ctx));
  } catch (e) { return fail(e); }
}
