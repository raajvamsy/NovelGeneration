import { getCtx, fail } from '@/lib/ctx';
import { getState } from '@/lib/game';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  try { return Response.json(await getState(await getCtx(req))); } catch (e) { return fail(e, 500); }
}
