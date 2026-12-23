import './style.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { Application, Assets } from 'pixi.js';
import spriteList from './data/sprites.json';
import { Game } from './engine/game';
import { charAssets } from './art/rig';
import { Story } from './engine/story/runner';
import { SCRIPTS1 } from './engine/story/scripts1';
import { SCRIPTS2 } from './engine/story/scripts2';
import { loadSettings } from './engine/settings';
import { clock, wait } from './engine/util';
import { openManual } from './ui/manual';
import { openSettings } from './ui/settings';
import { openScanner } from './ui/scanner';
import { openDebug } from './ui/debug';
import { openShop, drawFamilyTree } from './engine/endless';
import { prepareState } from './engine/debugPrep';
import { writeSave } from './engine/save';
import { music } from './engine/music';
import { crack } from './ui/overlays';

loadSettings();
// offline play once installed (production builds only, so dev reloads stay fresh)
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
const app = new Application();
await app.init({ resizeTo: window, background: '#8967aa', antialias: true, autoDensity: true, resolution: Math.min(devicePixelRatio, 2) });
document.body.prepend(app.canvas);

await Promise.all([
  document.fonts.load('700 20px Fredoka'),
  Assets.load(Object.keys(spriteList).map((alias) => ({ alias, src: `${import.meta.env.BASE_URL}sprites/${alias}.svg`, data: { resolution: 2 } }))),
  Assets.load(charAssets()),
]);

const game = new Game(app);
const loading = document.getElementById('loading');
if (loading) { loading.style.opacity = '0'; setTimeout(() => loading.remove(), 450); }
const story = new Story(game);
story.scripts = { ...SCRIPTS1, ...SCRIPTS2 };
const params = new URLSearchParams(location.search);
if (params.has('auto')) { story.auto = true; clock.scale = Number(params.get('auto')) || 6; game.narrator.speed = 0.05; }
if (game.state.tanks.find((t) => t.slot === 0)?.crack) crack(true);
drawFamilyTree(game);

game.actions = {
  manual: () => { game.manualNew = false; void openManual(game.state); },
  scanner: () => void openScanner(game.activeTank.humans, game.state.introduced, game.state.chapter >= 20 ? game.state.independence : undefined),
  settings: async () => { if (await openSettings()) game.resetSave(); },
  shop: () => void openShop(story),
  part2: () => {},
  debug: () => void openDebug((n) => { game.suppressSave = true; writeSave(prepareState(game.state, n)); location.reload(); }, () => story.solveNow?.()),
};

// Power system (Part 2): parents run treadmill shifts that light the alien's room and earn Stars.
let powerDay = game.state.day;
setInterval(() => {
  const s = game.state;
  if (s.chapter < 16 || !game.home.find('powerbox')) { game.roomLight = 1; return; }
  const p = s.power;
  game.roomLight = p.on ? 0.55 + p.shift * 0.055 : 0.3;
  if (s.day !== powerDay) { powerDay = s.day; if (p.on) s.stars += p.shift; }
  if (game.storyPhase !== 'free') return;
  const parents = game.home.humans.filter((h) => (h.s.role === 'main' || h.s.role === 'friend') && h.s.stage === 'adult');
  const tr = game.home.find('treadmill');
  for (const h of parents) {
    if (h.scripted || h.state !== 'idle') continue;
    if (p.on && tr && !tr.inUse && Math.random() < p.shift / 40) { void h.goUse(tr); h.s.needs.sleep = Math.max(0, h.s.needs.sleep - p.shift); }
    const kid = story.child;
    if (!p.on && kid && kid.tank === game.home && Math.random() < 0.08) { void h.walkTo(kid.x + 14, kid.floor).then(() => { h.dir = -1; kid.s.needs.company = Math.min(100, kid.s.needs.company + 20); void h.perform('laugh'); }); }
  }
}, 1000);

if (params.has('debug') || import.meta.env.DEV) {
  const { validateData } = await import('./data/validate');
  const { reaction } = await import('./engine/acts');
  const probe = game.humans[0] ?? null;
  const problems = validateData((n) => !probe || reaction(probe, n).name === n || ['shrug'].includes(n));
  for (const p of problems) console.error(`[data] ${p}`);
}
if (params.has('debug') || import.meta.env.DEV) Object.assign(window, { clock, __art: { PIXI: await import('pixi.js'), art: await import('./art/humanArt'), rig: await import('./art/rig'), acts: await import('./engine/acts') }, game, story, debugJump: (n: number) => { game.suppressSave = true; writeSave(prepareState(game.state, n)); location.reload(); } });
await wait(0.1);
music.setLayers(Math.min(6, 1 + game.home.s.rooms.length));
void story.run();
