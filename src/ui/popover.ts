import { el } from './dom';

const box = () => document.getElementById('popover')!;
let closer: (() => void) | null = null;

/** Small panel next to a placed item, for dials and switches. */
export function openPopover(x: number, y: number, title: string, content: Node[], onClose?: () => void) {
  closePopover();
  const b = box();
  b.replaceChildren(el('h3', { text: title }), ...content);
  b.className = 'panel show';
  const w = Math.min(260, innerWidth - 16);
  b.style.width = `${w}px`;
  b.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px`;
  b.style.top = `${Math.max(70, Math.min(innerHeight - 220, y - 170))}px`;
  closer = () => { b.className = 'panel'; onClose?.(); };
  const outside = (e: PointerEvent) => { if (!b.contains(e.target as Node)) { closePopover(); } };
  setTimeout(() => addEventListener('pointerdown', outside, { once: true, capture: true }), 0);
  (b.querySelector('input,button') as HTMLElement | null)?.focus();
}

export function closePopover() { const c = closer; closer = null; c?.(); }
export const popoverOpen = () => !!closer;

export function slider(label: string, min: number, max: number, value: number, onInput: (v: number) => void, names?: string[]) {
  const out = el('div', { text: names ? names[value] : String(value) });
  const input = el('input', { type: 'range', min: String(min), max: String(max), step: '1', value: String(value), 'aria-label': label }) as HTMLInputElement;
  input.addEventListener('input', () => { const v = Number(input.value); out.textContent = names ? names[v] : String(v); onInput(v); });
  return el('label', {}, el('span', { text: label }), input, out);
}
