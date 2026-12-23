import { el, sprite } from './dom';
import { settings } from '../engine/settings';
import { pro } from '../engine/pronouns';

/** The pet-care guide (and the alien's own thoughts) in a caption box. Tap to skip a line. */
export class Narrator {
  private box = document.getElementById('caption')!;
  private skip: (() => void) | null = null;
  private token = 0;
  speed = 1;

  constructor() {}

  private show(text: string, who: 'guide' | 'alien') {
    // the caption lets taps through to the tank; only the small arrow skips
    const next = el('button', { type: 'button', class: 'skip', 'aria-label': 'Next line', text: '›' });
    next.addEventListener('click', (e) => { e.stopPropagation(); this.skip?.(); });
    this.box.replaceChildren(sprite(who === 'guide' ? 'book' : 'alien'), el('span', { class: 'who', text: who === 'guide' ? 'Pet Care Guide' : 'You think' }), el('span', { text }), next);
    this.box.className = `panel show ${who === 'alien' ? 'alien' : ''}`;
  }

  /** Show lines one after another; resolves when the last is done. */
  async say(lines: string | string[], who: 'guide' | 'alien' = 'guide') {
    const my = ++this.token;
    for (const raw of Array.isArray(lines) ? lines : [lines]) {
      if (my !== this.token) return;
      const line = who === 'guide' ? pro(raw) : raw;
      this.show(line, who);
      const words = line.split(/\s+/).length;
      await new Promise<void>((res) => {
        const t = setTimeout(res, ((1400 + words * 330) * this.speed) / settings.narration);
        this.skip = () => { clearTimeout(t); res(); };
      });
    }
    if (my === this.token) this.hide();
  }

  /** Fire and forget. */
  flash(line: string, who: 'guide' | 'alien' = 'guide') { void this.say(line, who); }

  hide() { this.box.className = 'panel'; this.skip = null; }
}
