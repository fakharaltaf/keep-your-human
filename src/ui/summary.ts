import { el } from './dom';
import { dialog } from './dialog';
import { CHAPTERS } from '../data/chapters';
import type { Save } from '../engine/state';

/** End-of-part card: what you achieved, and what comes next. */
export function partSummary(s: Save, title: string, next: string) {
  const total = CHAPTERS.reduce((n, c) => n + Object.keys(c.wrong).length, 0);
  const mistakes = s.manual.mistakes.filter((m) => /^\d+:/.test(m)).length;
  const facts = s.manual.facts.filter((f) => !f.startsWith('hint:')).length;
  const stat = (label: string, value: string) => el('div', { class: 'stat' }, el('b', { text: value }), el('span', { text: label }));
  return dialog({
    title, cls: 'summary',
    body: [el('div', { class: 'stats' }, stat('days', String(s.day)), stat('trust', String(Math.round(s.trust))), stat('facts', String(facts)), stat('mistakes found', `${mistakes}/${total}`)), next],
    buttons: [{ label: 'Keep going', value: true, primary: true }],
  });
}
