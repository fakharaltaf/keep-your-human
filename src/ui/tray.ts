import { ITEMS, spriteOf } from '../data/items';
import { el, sprite } from './dom';

export type TrayMode = 'hidden' | 'puzzle' | 'free';

/** Item tray. Drag a button up to carry the item; click / Enter / Space drops it in from above. */
export class Tray {
  private el = document.getElementById('tray')!;
  ids: string[] = [];
  mode: TrayMode = 'hidden';
  constructor(private onDrag: (id: string, e: PointerEvent) => void, private onPlace: (id: string) => void) {}

  set(mode: TrayMode, ids: string[] = [], label?: string) {
    this.mode = mode;
    this.ids = ids;
    this.el.className = mode === 'hidden' ? 'hidden' : mode;
    this.el.setAttribute('aria-hidden', String(mode === 'hidden'));
    this.el.replaceChildren();
    if (label) this.el.append(el('span', { class: 'label', text: label }));
    for (const id of ids) this.el.append(this.button(id));
  }

  /** Wiggle the tray and send a ghost item gliding up into the tank. */
  nudge() {
    const btns = [...this.el.querySelectorAll('button')] as HTMLElement[];
    btns.forEach((b, i) => b.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 420, delay: i * 70 }));
    const first = btns[0]?.querySelector('img');
    if (!first) return;
    const r = first.getBoundingClientRect();
    const ghost = first.cloneNode() as HTMLImageElement;
    ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;pointer-events:none;z-index:7;filter:drop-shadow(0 3px 0 rgba(0,0,0,.3))`;
    document.body.append(ghost);
    const dx = innerWidth / 2 - r.left - r.width / 2, dy = innerHeight * 0.42 - r.top;
    ghost.animate([{ transform: 'translate(0,0) scale(1)', opacity: 0.9 }, { transform: `translate(${dx * 0.5}px,${dy * 0.7}px) scale(1.2)`, opacity: 0.9, offset: 0.6 }, { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 0 }], { duration: 1400, easing: 'ease-in-out' }).onfinish = () => ghost.remove();
  }

  /** Hide the tray while a mini-game or cinematic has the screen. */
  hide(on: boolean) { this.el.classList.toggle('hidden', on || this.mode === 'hidden'); }

  /** Small dots: how many parts of a multi-item solution are in place. */
  progress(done: number, total: number) {
    this.el.querySelector('.progress')?.remove();
    if (total < 2) return;
    const p = el('span', { class: 'progress', 'aria-label': `${done} of ${total} done` });
    for (let i = 0; i < total; i++) p.append(el('i', { class: i < done ? 'on' : '' }));
    this.el.append(p);
  }

  markUsed(id: string) { this.el.querySelector(`[data-id="${id}"]`)?.classList.add('used'); }

  private button(id: string) {
    const def = ITEMS[id];
    const b = el('button', { type: 'button', 'data-id': id, class: def.action ? 'action' : '', 'aria-label': def.action ? `Try: ${def.label}` : `Give: ${def.label}` }, sprite(spriteOf(def)), el('span', { text: def.label })) as HTMLButtonElement;
    let start: { x: number; y: number; id: number } | null = null;
    let dragged = false;
    b.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragged = false; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      const go = e.pointerType === 'mouse' ? Math.hypot(dx, dy) > 8 : dy < -10 && Math.abs(dy) > Math.abs(dx);
      if (!go) return;
      start = null;
      dragged = true;
      if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
      this.onDrag(id, e);
    });
    b.addEventListener('pointerup', () => { start = null; });
    b.addEventListener('pointercancel', () => { start = null; });
    b.addEventListener('click', () => { if (dragged) { dragged = false; return; } this.onPlace(id); });
    return b;
  }
}
