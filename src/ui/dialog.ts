import { button, el, sprite, ui } from './dom';

export interface DialogButton<T> { label: string; value: T; primary?: boolean; danger?: boolean }

/** A modal panel. Resolves with the chosen button's value (Escape picks the last button). */
export function dialog<T>(o: { title: string; body?: (Node | string)[]; buttons: DialogButton<T>[]; cls?: string; closeValue?: T }): Promise<T> {
  return new Promise((res) => {
    const prev = document.activeElement as HTMLElement | null;
    const panel = el('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title });
    const wrap = el('div', { class: `modal ${o.cls ?? ''}` }, panel);
    const done = (v: T) => { wrap.remove(); removeEventListener('keydown', onKey); prev?.focus?.(); res(v); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') done(o.closeValue ?? o.buttons[o.buttons.length - 1].value); };
    addEventListener('keydown', onKey);
    panel.append(el('h2', { text: o.title }), ...(o.body ?? []).map((b) => (typeof b === 'string' ? el('p', { text: b }) : b)));
    const row = el('div', { class: 'buttons' });
    for (const b of o.buttons) row.append(button(b.label, () => done(b.value), `btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}`));
    panel.append(row);
    ui().append(wrap);
    (row.querySelector('.primary') as HTMLElement ?? row.firstElementChild as HTMLElement)?.focus();
  });
}

export type PronounChoice = 'he' | 'she' | 'they';

/** Three buttons: she / he / they. */
export function pronounPicker(initial: PronounChoice | null, onPick: (p: PronounChoice) => void) {
  const row = el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Pronouns' });
  for (const [p, label] of [['she', 'she / her'], ['he', 'he / him'], ['they', 'they / them']] as const) {
    const b = el('button', { type: 'button', class: 'tab', role: 'radio', 'aria-pressed': String(initial === p), text: label });
    b.style.width = 'auto'; b.style.borderRadius = '12px';
    b.addEventListener('click', () => { onPick(p); row.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    row.append(b);
  }
  return el('div', {}, el('b', { text: 'Pronouns' }), row);
}

export async function askName(title: string, placeholder: string, fallback: string): Promise<{ name: string; pronoun: PronounChoice }> {
  const input = el('input', { type: 'text', maxlength: '14', placeholder, 'aria-label': 'Name' }) as HTMLInputElement;
  let pronoun: PronounChoice = 'they';
  const p = dialog({ title, body: [input, pronounPicker('they', (v) => { pronoun = v; })], buttons: [{ label: 'Done', value: 'ok', primary: true }] });
  setTimeout(() => input.focus(), 50);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') (input.closest('.panel')!.querySelector('.primary') as HTMLElement).click(); });
  await p;
  return { name: input.value.trim().replace(/[<>]/g, '').slice(0, 14) || fallback, pronoun };
}

/** For older saves: ask once which pronouns a human uses. */
export async function askPronoun(name: string): Promise<PronounChoice> {
  let pronoun: PronounChoice = 'they';
  await dialog({ title: `How should the guide talk about ${name}?`, body: [pronounPicker(null, (v) => { pronoun = v; })], buttons: [{ label: 'Done', value: 1, primary: true }] });
  return pronoun;
}

/** A fact card for the Human Care Manual. */
export function factCard(text: string, icon: string, stamp = 'New page in the Human Care Manual') {
  return dialog({ title: 'Fact', cls: 'fact', body: [el('span', { class: 'stamp', text: stamp }), el('div', {}, Object.assign(sprite(icon), { className: 'icon' }), el('p', { class: 'big', text }))], buttons: [{ label: 'Got it', value: true, primary: true }] });
}
