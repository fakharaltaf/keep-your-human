import { el } from './dom';
import { dialog, pronounPicker, type PronounChoice } from './dialog';
import { HAIRS, HAIR_STYLES, PANTS, SHIRTS, SKINS, randomLook } from '../data/looks';
import type { LookSave } from '../engine/state';

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Pick the look, clothes and name of a new human (chapter 10 and endless mode). */
export async function createHuman(title: string, fallbackName: string): Promise<{ look: LookSave; name: string; pronoun: PronounChoice }> {
  const look = randomLook();
  let pronoun: PronounChoice = 'they';
  const row = (label: string, list: number[], key: 'skin' | 'hair' | 'shirt' | 'pants') => {
    const wrap = el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': label });
    for (const [i, c] of list.entries()) {
      const b = el('button', { type: 'button', 'aria-label': `${label} ${i + 1}`, 'aria-pressed': String(look[key] === c), style: `background:${hex(c)}` });
      b.addEventListener('click', () => { look[key] = c; wrap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
      wrap.append(b);
    }
    return el('div', {}, el('b', { text: label }), wrap);
  };
  const styles = el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Hair style' });
  for (const s of HAIR_STYLES) {
    const b = el('button', { type: 'button', class: 'tab', 'aria-pressed': String(look.hairStyle === s), text: s });
    b.style.width = 'auto'; b.style.borderRadius = '12px';
    b.addEventListener('click', () => { look.hairStyle = s; styles.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    styles.append(b);
  }
  const name = el('input', { type: 'text', maxlength: '14', placeholder: fallbackName, 'aria-label': 'Name' }) as HTMLInputElement;
  await dialog({ title, body: [row('Skin', SKINS, 'skin'), row('Hair', HAIRS, 'hair'), el('b', { text: 'Hair style' }), styles, row('Shirt', SHIRTS, 'shirt'), row('Trousers', PANTS, 'pants'), el('b', { text: 'Name' }), name, pronounPicker('they', (v) => { pronoun = v; })], buttons: [{ label: 'Done', value: true, primary: true }] });
  return { look, name: name.value.trim().replace(/[<>]/g, '').slice(0, 14) || fallbackName, pronoun };
}
