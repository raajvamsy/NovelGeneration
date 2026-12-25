import 'server-only';
import { cookies } from 'next/headers';
import type { Ctx } from './game';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function getCtx(req: Request): Promise<Ctx> {
  const jar = await cookies();
  let id = jar.get('lv_player')?.value;
  if (!id || !/^[a-z0-9-]{10,64}$/.test(id)) {
    id = crypto.randomUUID();
    jar.set('lv_player', id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 400 });
  }
  const h = req.headers.get('x-lv-day') || '';
  const day = DAY.test(h) ? h : new Date().toISOString().slice(0, 10);
  return { playerId: id, day };
}

export function fail(e: unknown, status = 400) {
  return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status });
}
