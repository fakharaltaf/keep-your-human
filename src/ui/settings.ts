import { el } from './dom';
import { dialog } from './dialog';
import { settings, saveSettings } from '../engine/settings';

/** Settings: music, sound, text size, reduced motion, reset save. Resolves true if the player reset. */
export async function openSettings(): Promise<boolean> {
  const range = (label: string, key: 'music' | 'sound') => {
    const i = el('input', { type: 'range', min: '0', max: '1', step: '0.1', value: String(settings[key]), 'aria-label': label }) as HTMLInputElement;
    i.style.width = '100%'; i.style.height = '44px';
    i.addEventListener('input', () => { settings[key] = Number(i.value); saveSettings(); });
    return el('label', {}, el('b', { text: label }), i);
  };
  const size = el('select', { 'aria-label': 'Text size' }) as HTMLSelectElement;
  for (const [v, n] of [[0.9, 'Small'], [1, 'Medium'], [1.2, 'Large'], [1.4, 'Extra large']] as const) size.append(Object.assign(el('option', { value: String(v), text: n }), { selected: settings.textSize === v }));
  size.style.minHeight = '44px'; size.style.fontSize = '1em';
  size.addEventListener('change', () => { settings.textSize = Number(size.value); saveSettings(); });
  const narr = el('select', { 'aria-label': 'Narration speed' }) as HTMLSelectElement;
  for (const [v, n] of [[0.7, 'Slow'], [1, 'Normal'], [1.5, 'Fast']] as const) narr.append(Object.assign(el('option', { value: String(v), text: n }), { selected: settings.narration === v }));
  narr.style.minHeight = '44px'; narr.style.fontSize = '1em';
  narr.addEventListener('change', () => { settings.narration = Number(narr.value); saveSettings(); });
  const motion = el('input', { type: 'checkbox', 'aria-label': 'Reduced motion' }) as HTMLInputElement;
  motion.checked = settings.reducedMotion;
  motion.style.width = '28px'; motion.style.height = '28px';
  motion.addEventListener('change', () => { settings.reducedMotion = motion.checked; saveSettings(); });
  const r = await dialog<'close' | 'reset' | 'credits'>({
    title: 'Settings',
    body: [range('Music', 'music'), range('Sound', 'sound'), el('label', {}, el('b', { text: 'Text size ' }), size), el('p', {}, el('label', {}, el('b', { text: 'Narration speed ' }), narr), el('br'), el('small', { text: 'Tip: the › on a caption skips it.' })), el('p', {}, el('label', {}, motion, el('b', { text: ' Reduced motion (no shake, no zoom pops)' })))],
    buttons: [{ label: 'Credits', value: 'credits' }, { label: 'Reset save…', value: 'reset', danger: true }, { label: 'Close', value: 'close', primary: true }],
    closeValue: 'close',
  });
  if (r === 'credits') {
    await dialog({ title: 'Credits', body: ['Keep Your Human. Design, code, sound and music: made for you, in code.', el('p', {}, 'Item and emote art: ', el('a', { href: './sprites/OPENMOJI-LICENSE.txt', target: '_blank', rel: 'noopener', text: 'OpenMoji' }), ' (CC BY-SA 4.0), the open-source emoji project. Extra items drawn in the same style.'), el('p', {}, 'Characters: ', el('a', { href: 'https://kenney.nl', target: '_blank', rel: 'noopener', text: 'Kenney' }), ' Toon Characters (CC0), with outlines added.'), 'Font: Fredoka (SIL Open Font License).', 'Built with PixiJS, Vite and TypeScript.'], buttons: [{ label: 'Close', value: 0, primary: true }] });
    return false;
  }
  if (r !== 'reset') return false;
  const sure = await dialog({ title: 'Reset everything?', body: ['Your human, house and Manual will be gone. Settings stay.'], buttons: [{ label: 'Yes, start over', value: true, danger: true }, { label: 'Keep my human', value: false, primary: true }], closeValue: false });
  return sure;
}
