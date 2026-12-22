import { button, el, sprite } from './dom';

export interface HudInfo {
  day: number; clock: string; night: boolean; name: string; age?: string;
  trust: number; independence?: number;
  scanner: boolean; week: boolean; shop: boolean; part2: boolean; debug: boolean; stars?: number; manualNew: boolean;
}
export interface HudActions { manual(): void; scanner(): void; settings(): void; week(): void; shop(): void; part2(): void; debug(): void }

const heartSvg = (v: number) => `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="hc"><rect x="0" y="${24 - (24 * v) / 100}" width="24" height="24"/></clipPath></defs><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="#fff" stroke="#000" stroke-width="2"/><path clip-path="url(#hc)" d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="#ea5a47" stroke="#000" stroke-width="2"/></svg>`;
const doorSvg = (v: number) => { const w = 12 - (10 * v) / 100; return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="19" fill="#3d2466" stroke="#000" stroke-width="2"/><polygon points="5,3 ${5 + w},${3 + v / 40} ${5 + w},${22 - v / 40} 5,22" fill="#a57939" stroke="#000" stroke-width="2"/></svg>`; };

/** Top bar: day and clock at top left, Trust at top right, a few buttons. Nothing else. */
export class Hud {
  private root = document.getElementById('hud')!;
  private clock = el('div', { class: 'chip clock' });
  private trust = el('div', { class: 'chip heart', role: 'img' });
  private door = el('div', { class: 'chip door', role: 'img' });
  private stars = el('div', { class: 'chip' });
  private tools = el('div', { class: 'row' });
  private btn: Record<string, HTMLButtonElement> = {};
  private last = '';

  constructor(a: HudActions) {
    const right = el('div', { class: 'right' }, this.stars, this.door, this.trust);
    this.root.append(el('div', { class: 'bar' }, this.clock, right), el('div', { class: 'tools' }, this.tools));
    const mk = (id: string, label: string, icon: string, fn: () => void, cls = 'btn icon') => { const b = button(label, fn, cls, icon); b.title = label; this.btn[id] = b; this.tools.append(b); };
    mk('debug', 'Debug menu', 'puzzle', a.debug);
    mk('part2', 'A heart above the tank', 'heart', a.part2, 'btn primary');
    mk('week', '1 week', 'fastforward', a.week, 'btn week');
    mk('shop', 'Star shop', 'star', a.shop);
    mk('scanner', 'Scanner', 'magnifier', a.scanner);
    mk('manual', 'Human Care Manual', 'book', a.manual);
    mk('settings', 'Settings', 'gear', a.settings);
    this.btn.part2.querySelector('span')!.textContent = 'Part 2';
    this.btn.week.querySelector('span')!.textContent = '1 week';
  }

  /** Float "+10" / "-4" off the Trust heart, so every change is noticed. */
  trustPop(delta: number) {
    if (!delta) return;
    const f = el('div', { class: `trust-pop ${delta > 0 ? 'up' : 'down'}`, text: `${delta > 0 ? '+' : '−'}${Math.abs(Math.round(delta))} ♥`, 'aria-hidden': 'true' });
    this.trust.append(f);
    this.trust.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 380 });
    setTimeout(() => f.remove(), 1300);
  }

  /** A short toast above the tray. */
  toast(text: string, icon?: string) {
    const t = el('div', { class: 'toast panel', role: 'status' }, icon ? sprite(icon) : null, el('span', { text }));
    document.getElementById('ui')!.append(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2700);
  }

  hidden(on: boolean) { this.root.style.display = on ? 'none' : ''; }

  update(i: HudInfo) {
    const key = JSON.stringify(i);
    if (key === this.last) return;
    this.last = key;
    this.clock.replaceChildren(sprite(i.night ? 'moon' : 'sun'), el('span', {}, el('span', { text: `Day ${i.day} · ${i.clock}` }), el('small', { text: i.age ? `${i.name} · ${i.age}` : i.name })));
    this.trust.innerHTML = `${heartSvg(i.trust)}<span>${Math.round(i.trust)}</span>`;
    this.trust.setAttribute('aria-label', `Trust ${Math.round(i.trust)} of 100`);
    this.trust.title = 'Trust';
    this.door.style.display = i.independence === undefined ? 'none' : '';
    if (i.independence !== undefined) { this.door.innerHTML = `${doorSvg(i.independence)}<span>${Math.round(i.independence)}</span>`; this.door.setAttribute('aria-label', `Independence ${Math.round(i.independence)} of 100`); this.door.title = 'Independence'; }
    this.stars.style.display = i.stars === undefined ? 'none' : '';
    if (i.stars !== undefined) this.stars.replaceChildren(sprite('star', 'Stars'), el('span', { text: String(i.stars) }));
    const show = (id: string, on: boolean) => { this.btn[id].style.display = on ? '' : 'none'; };
    show('scanner', i.scanner); show('week', i.week); show('shop', i.shop); show('part2', i.part2); show('debug', i.debug);
    this.btn.manual.style.background = i.manualNew ? '#f1b31c' : '';
  }
}
