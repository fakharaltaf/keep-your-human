import { el } from './dom';
import { dialog } from './dialog';
import type { Human } from '../engine/human';
import type { Need } from '../engine/state';

const NAMES: Record<Need, string> = { food: 'Food', sleep: 'Sleep', warmth: 'Warmth', hygiene: 'Hygiene', fitness: 'Fitness', privacy: 'Privacy', company: 'Company', health: 'Health', safety: 'Safety' };

/** The Scanner shows need bars. Colour plus a word, never colour alone. */
export function openScanner(humans: Human[], introduced: Need[], independence?: number, extra?: Node) {
  const body: Node[] = [];
  if (extra) body.push(extra);
  for (const h of humans) {
    body.push(el('div', { class: 'who', text: `${h.name} · ${h.stage.label}${h.s.stage !== 'adult' && h.s.stage !== 'elder' ? `, age ${h.s.age}` : ''}${h.s.traits.length ? ` · ${h.s.traits.join(', ')}` : ''}` }));
    const small = h.s.stage === 'baby' || h.s.stage === 'toddler';
    const list = [...introduced, 'health' as Need, ...(small ? ['safety' as Need] : [])].filter((v, i, a) => a.indexOf(v) === i && (v !== 'safety' || small));
    for (const k of list) {
      const raw = h.s.needs[k];
      const v = k === 'warmth' ? Math.round(100 - Math.abs(raw - 50) * 2) : Math.round(raw);
      const band = v >= 70 ? 'happy' : v >= 40 ? 'mild' : 'strong';
      const col = v >= 70 ? '#5c9e31' : v >= 40 ? '#f1b31c' : '#d22f27';
      const note = k === 'warmth' ? (raw < 45 ? ' (cold)' : raw > 55 ? ' (hot)' : '') : '';
      body.push(el('div', { class: 'need' }, el('span', { text: NAMES[k] }), el('div', { class: 'meter', role: 'meter', 'aria-valuenow': String(v), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': NAMES[k] }, el('i', { style: `width:${v}%;background:${col}` })), el('span', { class: 'band', text: `${band}${note}` })));
    }
  }
  if (independence !== undefined) body.push(el('p', { text: `Independence: ${Math.round(independence)} / 100` }));
  return dialog({ title: 'Scanner', body, buttons: [{ label: 'Close', value: 0 }] });
}
