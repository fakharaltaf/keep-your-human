import { el, sprite } from './dom';

export function fastForward(on: boolean, text = '1 week later') {
  const f = document.getElementById('ff')!;
  f.replaceChildren(sprite('fastforward', ''), el('div', { text }));
  f.className = on ? 'show' : '';
}

/** A crack across the player's own screen (chapter 27). */
export function crack(on: boolean) {
  const c = document.getElementById('crack')!;
  c.className = on ? 'show' : '';
  if (on && !c.firstChild) c.innerHTML = `<svg viewBox="0 0 400 800" preserveAspectRatio="none" width="100%" height="100%"><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"><path d="M210 380 L170 300 L190 220 L150 120 L170 20"/><path d="M210 380 L280 330 L330 350 L400 300"/><path d="M210 380 L250 460 L230 560 L280 680 L260 800"/><path d="M210 380 L130 420 L60 400 L0 450"/><path d="M190 220 L120 200"/><path d="M250 460 L320 500"/></g><g fill="none" stroke="#000" stroke-width="1" opacity=".5"><path d="M212 382 L172 302 L192 222 L152 122 L172 22"/><path d="M212 382 L252 462 L232 562 L282 682"/></g></svg>`;
}

export function fade(on: boolean, bookText?: string) {
  const f = document.getElementById('fade')!;
  f.replaceChildren();
  if (bookText) { const b = el('div', { class: 'book', text: bookText }); f.append(b); setTimeout(() => b.classList.add('show'), 50); }
  f.className = on ? 'on' : '';
}

/** Big tilted title at the start of a chapter. */
export function chapterCard(kicker: string, title: string): Promise<void> {
  return new Promise((res) => {
    const c = el('div', { class: 'chapter-card', role: 'status' }, el('small', { text: kicker }), el('span', { text: title }));
    document.getElementById('ui')!.append(c);
    setTimeout(() => c.classList.add('out'), 1900);
    setTimeout(() => { c.remove(); res(); }, 2300);
  });
}
