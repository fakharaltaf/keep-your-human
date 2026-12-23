import { el, sprite } from './dom';
import { dialog } from './dialog';
import { CHAPTERS } from '../data/chapters';
import { AGE_PAGES } from '../data/text';
import type { Save } from '../engine/state';
import { pro } from '../engine/pronouns';

/** The Human Care Manual: facts, a Mistakes page that collects every wrong-item gag, and Growing Up. */
export async function openManual(s: Save) {
  manualSave = s;
  const body = el('div');
  const tabs = el('div', { class: 'tabs', role: 'tablist' });
  const pages: [string, () => Node][] = [
    ['Facts', () => cards(s.manual.facts.filter((f) => !f.startsWith('hint:')).map((f) => factEntry(f)), 'No facts yet. Watch your human.')],
    ['Mistakes', () => mistakesPage(s)],
  ];
  if (s.part2Unlocked) pages.push(['Growing Up', () => growing(s)]);
  pages.push(['How to play', () => cards([
    card('pizza', 'Give things', 'Drag an item from the tray at the bottom into the tank. Or tap it to drop it in.'),
    card('magnifier', 'Look closer', 'Tap your human for a clue. Pinch, scroll or double-tap to zoom. Drag empty space to pan.'),
    card('exclaim', 'Move things', 'Drag your human or any item. Drag an item out of the tank to remove it. Throw things, gently.'),
    card('sun', 'Dials and switches', 'Tap a placed sun, fan, light switch, closet or power box to adjust it.'),
    card('fastforward', 'Free time', 'Between problems, play with toys or press "1 week" to move the story on.'),
    card('heart', 'Trust', 'Right answers raise Trust, wrong ones lower it a little. Wrong answers are still worth trying: every gag goes in your Mistakes page.'),
  ], '')]);
  const show = (i: number) => {
    tabs.querySelectorAll('.tab').forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    body.replaceChildren(pages[i][1]());
  };
  pages.forEach(([name], i) => { const t = el('button', { class: 'tab', role: 'tab', type: 'button', text: name }); t.addEventListener('click', () => show(i)); tabs.append(t); });
  const found = s.manual.mistakes.length, total = allMistakes().length;
  show(0);
  await dialog({ title: 'Human Care Manual', body: [el('p', { text: `${s.manual.facts.filter((f) => !f.startsWith('hint:')).length} facts · ${found} of ${total} mistakes found` }), tabs, body], buttons: [{ label: 'Close', value: 0 }] });
}

function factEntry(key: string) {
  const ch = CHAPTERS.find((c) => `f${c.id}` === key);
  if (ch) return card(ch.icon, ch.title, ch.fact);
  const extra = EXTRA_FACTS[key];
  return card(extra?.[0] ?? 'book', extra?.[1] ?? 'Note', extra?.[2] ?? key);
}

export const EXTRA_FACTS: Record<string, [string, string, string]> = {
  power: ['powerbox', 'The power box', 'Humans make more of you when the box is off. They called it "family time".'],
  endless: ['star', 'Endless care', 'Happy humans earn Stars. Unhappy humans earn a talking-to.'],
};

/** Found gags as cards; unfound ones as small tiles, grouped by chapter. */
function mistakesPage(s: Save) {
  const list = allMistakes();
  const byCh = new Map<number, typeof list>();
  for (const m of list) { const c = Number(m.key.split(':')[0]); if (!byCh.has(c)) byCh.set(c, []); byCh.get(c)!.push(m); }
  const wrap = el('div', { class: 'cards' });
  for (const [c, ms] of byCh) {
    const found = ms.filter((m) => s.manual.mistakes.includes(m.key));
    const ch = CHAPTERS.find((x) => x.id === c);
    const sh = subjectFor(ch?.part ?? 1);
    const row = el('div', { class: 'mrow' }, el('b', { text: `${c}. ${pro(ch?.title ?? '', sh?.pronoun ?? 'he', sh?.name ?? '')}` }), el('span', { class: 'tiles' }, ...ms.map((m) => el('span', { class: `tile ${s.manual.mistakes.includes(m.key) ? 'got' : ''}`, title: s.manual.mistakes.includes(m.key) ? m.title : 'not found yet' }, s.manual.mistakes.includes(m.key) ? sprite(m.sprite) : '?'))));
    wrap.append(row);
    for (const m of found) wrap.append(card(m.sprite, m.title, m.line, 'mistake'));
  }
  return wrap;
}

let manualSave: Save | null = null;
const subjectFor = (part: number) => manualSave?.humans.find((h) => h.role === (part === 2 ? 'child' : 'main')) ?? manualSave?.humans.find((h) => h.role === 'gen');
function allMistakes() {
  return CHAPTERS.flatMap((c) => Object.entries(c.wrong).map(([id, w]) => { const h = subjectFor(c.part); return { key: `${c.id}:${id}`, sprite: w.sprite ?? id, title: `Ch ${c.id}: ${w.label ?? id}`, line: pro(w.line, h?.pronoun ?? 'he', h?.name ?? '') }; }));
}

function card(icon: string, title: string, text: string, cls = '') {
  return el('div', { class: `card ${cls}` }, sprite(icon), el('b', { text: title }), el('span', { text }));
}
function cards(list: Node[], empty: string) { return list.length ? el('div', { class: 'cards' }, ...list) : el('p', { text: empty }); }

function growing(s: Save) {
  const chart = el('div', { class: 'growth', 'aria-label': 'Growth chart on the door frame' });
  for (const a of s.ages) chart.append(el('div', {}, el('span', { style: `height:${18 + a * 9}px` }), el('small', { text: `${a}` })));
  const list = AGE_PAGES.filter((p) => s.ages.includes(p.age)).map((p) => card(p.icon, `Age ${p.age}`, p.text));
  return el('div', {}, el('p', { text: 'Marks on the door frame:' }), chart, cards(list, 'He has not been born yet.'));
}
