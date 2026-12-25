import { getCtx, fail } from '@/lib/ctx';
import { choose } from '@/lib/game';
export async function POST(req: Request) {
  try {
    const ctx = await getCtx(req);
    const b = await req.json();
    return Response.json(await choose(ctx, b.index === 1 ? 1 : 0));
  } catch (e) { return fail(e); }
}
