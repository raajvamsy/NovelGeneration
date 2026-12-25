// Optional: rewrite a villager's line in their own voice with a free hosted model.
// The facts are fixed by the game; the model only rephrases, so it can't contradict the world.
// No key, a slow answer or any error: the template line is used as is.
import 'server-only';
import { VILLAGERS, type VillagerKey } from './content';

export async function voiceLine(villager: VillagerKey, line: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return line;
  const v = VILLAGERS[villager];
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        temperature: 0.7,
        max_tokens: 160,
        messages: [
          { role: 'system', content: `You are ${v.name}, the ${v.role.toLowerCase()} of a cosy pixel village. ${v.blurb} Rewrite the line below in your own warm voice. Keep every fact, number, quote and both choices exactly. Under 60 words. No emoji. Reply with the line only.` },
          { role: 'user', content: line },
        ],
      }),
    });
    clearTimeout(t);
    if (!res.ok) return line;
    const data = await res.json();
    const out = String(data?.choices?.[0]?.message?.content || '').trim().replace(/^"|"$/g, '');
    return out.length > 20 && out.length < 500 ? out : line;
  } catch {
    return line;
  }
}
