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
