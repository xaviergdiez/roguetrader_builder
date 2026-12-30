// The crew's hull picked from the GM's Fleet tab, and a compartment's state on the ship plan carried onto
// its deck: marked damaged and burning, the deck it already had opens with the fire lit and wreckage down;
// put out and repaired, both come up again.
import { launch } from './cdp.mjs';
import { tmpdir } from 'node:os';
const SP = process.argv[2] || tmpdir();
const b = await launch({ width: 1400, height: 1500, port: 9662 });
const { evaluate, shot, sleep, send } = b;
let failed = false;
const check = (c, m) => { if (!c) { failed = true; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const clickText = (sel, re) => evaluate(`(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>new RegExp(${JSON.stringify(re)},'i').test(x.textContent.trim())); if(!e || e.disabled) return false; e.click(); return true; })()`);
const waitFor = async (js, ms = 6000) => { for (let t = 0; t < ms; t += 150) { if (await evaluate(js)) return true; await sleep(150); } return false; };
// A React select: the native setter, then the change event React listens for.
const choose = (find, optRe) => evaluate(`(() => { const s=(${find})(); if(!s) return null;
  const o=[...s.options].find(o=>o.value && new RegExp(${JSON.stringify(optRe)},'i').test(o.textContent)); if(!o) return null;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,o.value);
  s.dispatchEvent(new Event('change',{bubbles:true})); return o.textContent; })()`);
const byLabel = (l) => `() => document.querySelector(${JSON.stringify(`select[aria-label="${l}"]`)})`;
const inLabel = (t) => `() => [...document.querySelectorAll('label.rt-shipsel')].find(l=>l.textContent.includes(${JSON.stringify(t)}))?.querySelector('select')`;
const room = (re) => evaluate(`(() => { const g=[...document.querySelectorAll('.rt-plan-room')].find(x=>new RegExp(${JSON.stringify(re)}).test(x.getAttribute('aria-label'))); if(!g) return null;
  g.dispatchEvent(new MouseEvent('click',{bubbles:true})); return g.getAttribute('aria-label'); })()`);
const log = () => evaluate(`[...document.querySelectorAll('.rt-gmlog li')].map(l=>l.innerText)`);
const tab = (name) => clickText('.rt-dtab', '^' + name);

try {
  await send('Network.enable');
  await send('Network.setCookie', { name: 'sid', value: 'SIM1', domain: 'localhost', path: '/' });
  await send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1500);
  await evaluate(`localStorage.clear(); indexedDB.deleteDatabase('rt-local'); true`);
  await send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1800);
  await evaluate(`document.querySelector('.rt-headbtn.gm').click()`);
  check(await waitFor(`!!document.querySelector('dialog[aria-label="GM dashboard"][open]')`), 'the GM dashboard opens');

  console.log('--- Fleet: the crew\u2019s ship has no hull, and the GM can give it one');
  await tab('Fleet'); await sleep(300);
  check(await evaluate(`!!document.querySelector('select[aria-label="Your ship\\'s hull"]')`), 'a hull picker for the crew\u2019s ship');
  const picked = await choose(byLabel("Your ship's hull"), 'Dauntless');
  check(Boolean(picked), 'picked: ' + picked);
  check(await waitFor(`[...document.querySelectorAll('.rt-gmtabbody .rt-entry-t')].some(e=>/\\(crew\\)/.test(e.textContent))`), 'the crew\u2019s ship is in the fleet with its hull');
  check(await evaluate(`!document.querySelector('select[aria-label="Your ship\\'s hull"]')`), 'and the picker has gone');
  check(await evaluate(`[...document.querySelectorAll('.rt-gmvitals')][0]?.innerText.match(/HULL\\s+(\\d+)\\/(\\d+)/)?.slice(1).every(n=>+n>0)`), 'whole, not wrecked at 0 hull');
  const enemy = await choose(inLabel('Add enemy'), 'Sword|Raider|Frigate');
  check(Boolean(enemy), 'and an enemy: ' + enemy);
  await sleep(300);

  console.log('--- Ship plan: a compartment mapped while all is well');
  await tab('Ship plan'); await sleep(500);
  const shown = await choose(byLabel('Ship to show'), '^(?!.*crew)');
  check(Boolean(shown), 'the enemy\u2019s plan: ' + shown);
  await sleep(400);
  let r = await room('^Life Sustainer');
  check(Boolean(r), 'its Life Sustainer: ' + r);
  await sleep(200);
  check(await clickText('.rt-plan-card .rt-btn', '^Map this compartment$'), 'mapped');
  check(await waitFor(`[...document.querySelectorAll('.rt-gmlog li')].some(l=>/Life Sustainer: mapped/.test(l.innerText))`), 'into the library');
  check(!(await log()).some((l) => /fire in|wreckage/i.test(l)), 'with nothing burning: it is working');

  console.log('--- marked damaged and burning, then "Open its deck"');
  await tab('Ship plan'); await sleep(400);
  await choose(byLabel('Ship to show'), '^(?!.*crew)'); await sleep(200);
  r = await room('^Life Sustainer'); await sleep(200);
  check(await clickText('.rt-plan-card .rt-btn', '^Damaged$'), 'marked damaged');
  check(await clickText('.rt-plan-card .rt-btn', '^Set it burning$'), 'and burning');
  await sleep(200);
  check(await evaluate(`/Damaged/.test([...document.querySelectorAll('.rt-plan-room')].find(x=>/^Life Sustainer/.test(x.getAttribute('aria-label')))?.getAttribute('aria-label'))`), 'the plan says so');
  check(await clickText('.rt-plan-card .rt-btn', '^Open its deck$'), 'its deck opened');
  check(await waitFor(`[...document.querySelectorAll('.rt-gmlog li')].some(l=>/Life Sustainer: Fire in \\d+ squares with smoke round it and wreckage in \\d+/.test(l.innerText))`),
    'the deck it had is burning, smoke round it, wreckage down: ' + (await log()).find((l) => /Fire in/.test(l)));
  // The deck's pictures: the ground's own wreckage, and the fire, asked for and loaded.
  check(await waitFor(`performance.getEntriesByType('resource').some(e=>/\\/maps\\/tokens\\/enginarium\\/wreck_[a-z]+\\.webp$/.test(e.name))`, 8000),
    'the Enginarium\u2019s own wreckage pictures are fetched: ' + await evaluate(`performance.getEntriesByType('resource').filter(e=>/maps\\/tokens/.test(e.name)).map(e=>e.name.replace(/^.*tokens\\//,'')).join(', ')`));
  await sleep(1500);
  await shot(SP + '/shipstate-burning.png');

  console.log('--- opened again with nothing changed: left as it is');
  const before = (await log()).length;
  await tab('Ship plan'); await sleep(400);
  await choose(byLabel('Ship to show'), '^(?!.*crew)'); await sleep(200);
  await room('^Life Sustainer'); await sleep(200);
  await clickText('.rt-plan-card .rt-btn', '^Open its deck$'); await sleep(800);
  check((await log()).length === before, 'nothing laid twice');

  console.log('--- the fire put out and the compartment repaired');
  await tab('Ship plan'); await sleep(400);
  await choose(byLabel('Ship to show'), '^(?!.*crew)'); await sleep(200);
  await room('^Life Sustainer'); await sleep(200);
  check(await clickText('.rt-plan-card .rt-btn', '^Put the fire out$'), 'put out');
  check(await clickText('.rt-plan-card .rt-btn', '^Working$'), 'repaired');
  await clickText('.rt-plan-card .rt-btn', '^Open its deck$');
  check(await waitFor(`[...document.querySelectorAll('.rt-gmlog li')].some(l=>/Life Sustainer: \\d+ squares cleared/.test(l.innerText))`),
    'what the plan laid is taken up: ' + (await log()).find((l) => /cleared/.test(l)));

  check(b.errors.length === 0, 'no page errors' + (b.errors.length ? ': ' + b.errors.join(' | ') : ''));
} catch (e) {
  failed = true; console.log('  FAIL', e.stack || e.message);
} finally {
  await b.close();
}
process.exit(failed ? 1 : 0);
