import { el } from './dom';
import { dialog, pronounPicker, type PronounChoice } from './dialog';
import { randomLook } from '../data/looks';
import { CHARACTERS, CHAR_LABEL, type CharId } from '../art/rig';
import type { LookSave } from '../engine/state';

/** Pick who the new human is (one of the Kenney characters), their name and pronouns. */
export async function createHuman(title: string, fallbackName: string): Promise<{ look: LookSave; name: string; pronoun: PronounChoice }> {
  const look = randomLook();
  let pronoun: PronounChoice = 'they';
  const row = el('div', { class: 'swatches chars', role: 'radiogroup', 'aria-label': 'Who' });
  for (const c of CHARACTERS) {
    const b = el('button', { type: 'button', role: 'radio', 'aria-label': CHAR_LABEL[c], 'aria-pressed': String(look.char === c) });
    b.append(el('img', { src: `${import.meta.env.BASE_URL}chars/${c}/head.png`, alt: '' }));
    b.addEventListener('click', () => { look.char = c as CharId; row.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    row.append(b);
  }
  const name = el('input', { type: 'text', maxlength: '14', placeholder: fallbackName, 'aria-label': 'Name' }) as HTMLInputElement;
  await dialog({ title, body: [el('b', { text: 'Who' }), row, el('b', { text: 'Name' }), name, pronounPicker('they', (v) => { pronoun = v; })], buttons: [{ label: 'Done', value: true, primary: true }] });
  return { look, name: name.value.trim().replace(/[<>]/g, '').slice(0, 14) || fallbackName, pronoun };
}
