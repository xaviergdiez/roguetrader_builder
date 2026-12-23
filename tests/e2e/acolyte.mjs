// The Acolyte: choices that open choices, free Aptitudes, 500 XP to spend, and a sheet that survives a reload.
import { launch } from './cdp.mjs';
import { tmpdir } from 'node:os';
const SP = process.argv[2] || tmpdir();
const b = await launch({ width: 1100, height: 2300, port: 9612 });
const { evaluate, shot, sleep } = b;
let failed = false;
const check = (c, m) => { if (!c) { failed = true; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const clickText = (sel, re) => evaluate(`(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>new RegExp(${JSON.stringify(re)},'i').test(x.textContent)); if(!e) return false; e.click(); return true; })()`);
const step = async (i) => { await evaluate(`document.querySelectorAll('.rt-step')[${i}].click()`); await sleep(500); };
const text = (sel) => evaluate(`(document.querySelector(${JSON.stringify(sel)})?.innerText||'').replace(/\\s+/g,' ')`);
const saved = () => evaluate(`JSON.parse(localStorage.getItem('rt:current')||'{}')`);
const row = (name) => evaluate(`(() => { const e=[...document.querySelectorAll('.rt-advances .rt-adv')].find(x=>x.querySelector('.rt-adv-n').firstChild.textContent===${JSON.stringify(name)}); return e ? { t: e.innerText.replace(/\\s+/g,' '), off: e.querySelector('.rt-adv-b').disabled } : null; })()`);
const press = async (name) => { await evaluate(`[...document.querySelectorAll('.rt-advances .rt-adv')].find(x=>x.querySelector('.rt-adv-n').firstChild.textContent===${JSON.stringify(name)}).querySelector('.rt-adv-b').click()`); await sleep(250); };
const setInput = (sel, v) => evaluate(`(() => { const s=document.querySelector(${JSON.stringify(sel)}); if(!s) return false; const P=s.tagName==='SELECT'?HTMLSelectElement:HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype,'value').set.call(s,${JSON.stringify(v)}); s.dispatchEvent(new Event(s.tagName==='SELECT'?'change':'input',{bubbles:true})); return true; })()`);
const tab = async (re) => { await clickText('[role=tab]', re); await sleep(300); };
try {
  await b.send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1300);
  await evaluate(`localStorage.clear()`); await b.send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1500);

  console.log('--- an Imperial World Arbites Seeker');
  await clickText('.rt-card', '^Imperial World'); await sleep(300);
  await step(5);
  check(await clickText('.rt-card', '^Acolyte'), 'the career is offered'); await sleep(300);
  check(!/Skill: one of/i.test(await text('.rt-card.sel')), 'nothing nested shows before a Background is picked');
  await clickText('.rt-opt', '^Adeptus Arbites$'); await sleep(200);
  check(/The Face of the Law/.test(await text('.rt-card.sel')), 'the Background says what it brings');
  await clickText('.rt-opt', '^Offence$'); await clickText('.rt-opt', '^Interrogation$'); await sleep(200);
  await clickText('.rt-opt', '^Pistol and Basic Weapon Training \\(Solid'); await sleep(200);
  await clickText('.rt-opt', '^Seeker$'); await sleep(200);
  await clickText('.rt-opt', '^Keen Intuition$'); await sleep(200);
  await shot(SP + '/aco-1.png');

  await step(6);
  await clickText('.rt-btn', 'Roll'); await sleep(300);
  await step(7);
  console.log('--- the sheet');
  let t = await text('.rt-dpanel');
  check(/Interrogation/.test(t) && !/Inquiry/.test(t), 'the skill picked is on it, the one refused is not');
  await tab('Gear'); t = await text('.rt-dpanel');
  check(/Shotgun/.test(t) && /Shock Maul/.test(t) && /Manacles/.test(t), 'the Background’s kit is issued');

  console.log('--- 500 XP, priced by Aptitude');
  await tab('Advances'); t = await text('.rt-advances');
  check(/0 spent of 500 spendable/.test(t), 'the same 500 as an Explorer');
  check(/Your home world has none of its own/.test(t), 'an Imperial World leaves an Aptitude free');
  check(/tertiary.{0,40}\+5 \(500\)/i.test((await row('Agility')).t), 'Agility is dear: ' + (await row('Agility')).t);
  await setInput('.rt-advances select[aria-label^="Free Aptitude"]', 'Agility'); await sleep(300);
  check(/\+5 \(250\)/.test((await row('Agility')).t), 'and cheaper once it is the free Aptitude');
  await shot(SP + '/aco-2.png');

  console.log('--- buying');
  check(/2 of 2 100 Buy/i.test((await row('Charm')).t), 'both its Aptitudes held, so 100: ' + (await row('Charm')).t);
  check((await row('Interrogation')) === null, 'what is known is not sold again');
  await press('Charm');
  t = await text('.rt-advances');
  check(/100 spent of 500/.test(t), 'Charm cost 100');
  check(/Refund/i.test((await row('Charm')).t), 'and can be handed back');
  await setInput('.rt-acotools input', 'charm'); await sleep(250);
  check(/Rank II required/.test((await row('Charm +10')).t), 'its next step waits for Rank II');
  await setInput('.rt-acotools input', 'unarmed spec'); await sleep(250);
  check(/bare hands/.test((await row('Unarmed Specialist')).t), 'a Dark Heresy talent says what it does');
  await setInput('.rt-acotools input', ''); await sleep(200);
  await clickText('.rt-acotools .rt-opt', '^Talents$'); await sleep(250);
  await evaluate(`document.querySelector('.rt-acotools').scrollIntoView()`); await sleep(200);
  await shot(SP + '/aco-3.png');
  check(!(await evaluate(`[...document.querySelectorAll('.rt-acotools .rt-opt')].some(x=>x.textContent==='Psychic')`)), 'no psychic tab for one who is not a psyker');
  check(/Whose agent|carta|Ordo|master/i.test(await text('.rt-advances')), 'the Inquisition panel is there from the start');

  console.log('--- all of it survives a reload');
  await sleep(700);
  const s = await saved();
  check(s.choices.aco_role === 'Seeker' && s.choices.aco_spare_1 === 'Agility', 'choices are saved');
  await b.send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1800);
  await step(7); await tab('Advances');
  check(/100 spent of 500/.test(await text('.rt-advances')), 'as is what was bought');

  console.log('--- a Mystic');
  await step(5); await clickText('.rt-opt', '^Mystic$'); await sleep(200);
  await clickText('.rt-opt', '^Telepathy$'); await clickText('.rt-opt', '^Warp Sense$'); await sleep(200);
  await step(7); await tab('Advances');
  check(await clickText('.rt-acotools .rt-opt', '^Psychic$'), 'has a psychic tab'); await sleep(250);
  check(/200/.test((await row('Psy Rating 2')).t) && !(await row('Psy Rating 2')).off, 'Psy Rating 2 at the Astropath’s 200, open at Rank I');

  console.log('--- on a phone');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1900, deviceScaleFactor: 1, mobile: true }); await sleep(400);
  check(await evaluate(`document.documentElement.scrollWidth <= 390`), 'nothing runs off the side');
  await evaluate(`document.querySelector('.rt-acotools').scrollIntoView()`); await sleep(200);
  await shot(SP + '/aco-4.png');
} catch (e) { failed = true; console.log('FAIL', e.stack || e.message); }
console.log('errors', b.errors.slice(0, 3));
if (b.errors.length) failed = true;
await b.close(); process.exit(failed ? 1 : 0);
