import type { Settings } from './state';
import { setBuzz, setVolumes } from './audio';

const KEY = 'kyh-settings';
export const settings: Settings = { music: 0.6, sound: 0.8, textSize: 1, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, narration: 1 };

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s === 'object') for (const k of Object.keys(settings) as (keyof Settings)[]) if (typeof s[k] === typeof settings[k]) (settings as unknown as Record<string, unknown>)[k] = s[k];
  } catch { /* defaults */ }
  applySettings();
}

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  applySettings();
}

function applySettings() {
  document.documentElement.style.setProperty('--ts', String(settings.textSize));
  document.documentElement.classList.toggle('reduced', settings.reducedMotion);
  setVolumes(settings.music, settings.sound);
  setBuzz(!settings.reducedMotion);
}
