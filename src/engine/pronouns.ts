// Pronouns for narration. The text is written with he/him/his; this swaps them for the
// human's chosen pronouns. For "they", the subject becomes the human's name so verbs still agree.
export type Pronoun = 'he' | 'she' | 'they';

export const ctx: { p: Pronoun; name: string } = { p: 'he', name: '' };

const cap = (w: string, like: string) => (like[0] === like[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w);

export function pro(text: string, p: Pronoun = ctx.p, name: string = ctx.name): string {
  if (p === 'he') return text;
  const map: Record<string, string> = p === 'she'
    ? { he: 'she', him: 'her', his: 'her', himself: 'herself' }
    : { he: name || 'they', him: 'them', his: 'their', himself: 'themself' };
  return text.replace(/\b(he|him|his|himself)\b/gi, (w) => {
    const r = map[w.toLowerCase()];
    return p === 'they' && w.toLowerCase() === 'he' && name ? name : cap(r, w);
  });
}

/** Set who the narration is about. */
export function narrateAbout(p: Pronoun | undefined, name: string) { ctx.p = p ?? 'they'; ctx.name = name; }
