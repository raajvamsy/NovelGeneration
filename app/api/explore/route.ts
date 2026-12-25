import { getCtx, fail } from '@/lib/ctx';
import { exploreDone } from '@/lib/game';
// Only the kind and name of a public place are stored. Never coordinates or paths.
export async function POST(req: Request) {
  try {
    const ctx = await getCtx(req);
    const b = await req.json();
    return Response.json(await exploreDone(ctx, String(b.kind), String(b.name || 'a public place')));
  } catch (e) { return fail(e); }
}
