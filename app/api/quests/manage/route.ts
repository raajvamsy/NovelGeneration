import { getCtx, fail } from '@/lib/ctx';
import { addHabit, removeHabit, getState } from '@/lib/game';
const KINDS = ['work', 'body', 'care'];
const STATS = ['str', 'foc', 'vit', 'wis', 'spi'];
export async function POST(req: Request) {
  try {
    const ctx = await getCtx(req);
    const b = await req.json();
    if (!KINDS.includes(b.kind) || !STATS.includes(b.stat) || !String(b.title || '').trim()) throw new Error('Give the quest a name, a type and a stat');
    await addHabit(ctx, {
      kind: b.kind, stat: b.stat, title: String(b.title).trim(),
      minutes: b.minutes ? Math.max(5, Math.min(180, Number(b.minutes))) : undefined,
      target: b.target ? Math.max(2, Math.min(20, Number(b.target))) : undefined,
      icon: typeof b.icon === 'string' ? b.icon : undefined,
    });
    return Response.json(await getState(ctx));
  } catch (e) { return fail(e); }
}
export async function DELETE(req: Request) {
  try {
    const ctx = await getCtx(req);
    const id = Number(new URL(req.url).searchParams.get('id'));
    await removeHabit(ctx, id);
    return Response.json(await getState(ctx));
  } catch (e) { return fail(e); }
}
