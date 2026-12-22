import { button, el } from './dom';
import { dialog } from './dialog';
import { CHAPTERS } from '../data/chapters';

/** ?debug: jump to any chapter (and so any age). */
export async function openDebug(jump: (n: number) => void, auto: () => void) {
  const list = el('div', { class: 'debug-list' });
  for (const c of [...CHAPTERS.map((ch) => ({ id: ch.id, label: `${ch.id}. ${ch.title}${ch.age !== undefined ? ` (age ${ch.age})` : ''}` })), { id: 29, label: '29. Generations' }]) list.append(button(c.label, () => jump(c.id), 'btn'));
  await dialog({ title: 'Debug: jump to chapter', body: [list, button('Auto-solve current problem', auto, 'btn primary')], buttons: [{ label: 'Close', value: 0 }] });
}
