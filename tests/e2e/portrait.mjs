// The portrait keeps up with the character: generated, told what changed, evolved from the old picture,
// every one kept in a history that can put an old one back, download it, or let it go.
import { launch } from './cdp.mjs';
import { tmpdir } from 'node:os';
const SP = process.argv[2] || tmpdir();
const PEEK = 'http://127.0.0.1:5292';
const b = await launch({ width: 1300, height: 1800, port: 9661 });
const { evaluate, shot, sleep, send } = b;
let failed = false;
const check = (c, m) => { if (!c) { failed = true; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const clickText = (sel, re) => evaluate(`(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>new RegExp(${JSON.stringify(re)},'i').test(x.textContent)); if(!e) return false; e.click(); return true; })()`);
const click = (sel) => evaluate(`(() => { const e=document.querySelector(${JSON.stringify(sel)}); if(!e || e.disabled) return false; e.click(); return true; })()`);
const avatar = () => evaluate(`(() => { const i=document.querySelector('.rt-port-img img'); return i ? i.getAttribute('src').slice(0, 30) : null; })()`);
const due = () => evaluate(`document.querySelector('.rt-port-due')?.innerText.replace(/\\s+/g,' ') || ''`);
const evolveDue = () => evaluate(`!!document.querySelector('.rt-picon.due[aria-label="Evolve portrait"]')`);
const history = () => evaluate(`[...document.querySelectorAll('dialog[open] .rt-phist-item')].map(li => ({
  when: li.querySelector('.rt-phist-when').innerText.replace(/\\s+/g,' '), cap: li.querySelector('.rt-phist-cap')?.innerText || '', on: li.classList.contains('on') }))`);
const waitFor = async (js, ms = 6000) => { for (let t = 0; t < ms; t += 150) { if (await evaluate(js)) return true; await sleep(150); } return false; };
const lastImage = async () => (await fetch(PEEK + '/?lastImage=1')).json();

try {
  await send('Network.enable');
  await send('Network.setCookie', { name: 'sid', value: 'SIM1', domain: 'localhost', path: '/' });
  await send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1500);
  await evaluate(`localStorage.clear(); indexedDB.deleteDatabase('rt-local'); true`);
  await send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1800);
  await clickText('.rt-card', '^T.au'); await sleep(500);
  await clickText('.rt-card', 'T.au Fire Warrior'); await sleep(500);
  await clickText('.rt-opt', '^Precise Hunter$'); await sleep(200);
  await evaluate(`document.querySelectorAll('.rt-step')[6].click()`); await sleep(400);
  await clickText('.rt-btn', 'Roll 2d10 on the T.au base'); await sleep(200);
  await evaluate(`document.querySelectorAll('.rt-step')[7].click()`); await sleep(700);

  console.log('--- a first portrait, kept as it goes up');
  check(await avatar() === null, 'no portrait yet');
  check(await evaluate(`document.querySelector('[aria-label="Evolve portrait"]').disabled`), 'nothing to evolve yet');
  await click('[aria-label="Generate portrait"]');
  check(await waitFor(`!!document.querySelector('.rt-port-img img')`), 'a portrait is on the sheet');
  let li = await lastImage();
  check(li && li.parts === 1 && li.image === null, 'painted from words alone');
  check(/T'au Fire Warrior/.test(li.text), 'from this character');
  check(await due() === '' && !(await evolveDue()), 'and nothing has changed since it');

  console.log('--- the sheet moves on: the plate says what changed');
  await click('[aria-label="Raise Corruption Points"]'); await sleep(300);
  check(/Changed since this portrait: Corruption: Tainted/.test(await due()), 'it says: ' + await due());
  check(await evolveDue(), 'and Evolve is lit');
  await shot(SP + '/portrait-due.png');

  console.log('--- evolved from the old picture, not painted anew');
  const first = await avatar();
  await click('[aria-label="Evolve portrait"]');
  check(await waitFor(`!document.querySelector('.rt-picon.busy')`), 'it finishes');
  li = await lastImage();
  check(li && li.parts === 2 && /^image\/jpeg:\d+$/.test(li.image || ''), 'the portrait on the sheet went with it: ' + (li && li.image));
  check(/^Edit the attached portrait/.test(li.text) && /The warp has marked the figure: the faintest wrongness/.test(li.text), 'as an edit, naming the change');
  check(await avatar() !== null && await due() === '', 'the new one is up, and up to date');
  void first;

  console.log('--- the history: both, newest first, the one on the sheet marked');
  await click('[aria-label="Portrait history"]');
  check(await waitFor(`document.querySelectorAll('dialog[open] .rt-phist-item').length === 2`), 'two portraits kept');
  let h = await history();
  console.log('   ', JSON.stringify(h.map((x) => x.when + ' | ' + x.cap)));
  check(/Evolved/.test(h[0].when) && h[0].on && /On the sheet/.test(h[0].when), 'the evolved one first, on the sheet');
  check(/Generated/.test(h[1].when) && !h[1].on, 'then the generated one');
  check(/Corruption: Tainted/.test(h[0].cap) && !/Corruption/.test(h[1].cap), 'each says what it showed');
  await shot(SP + '/portrait-history.png');

  console.log('--- download any of them');
  await evaluate(`window.__downloads = []; HTMLAnchorElement.prototype.click = function () { window.__downloads.push({ name: this.download, href: this.href.slice(0, 5) }); }; true`);
  await evaluate(`[...document.querySelectorAll('dialog[open] .rt-phist-item')][1].querySelector('.rt-phist-btns button:nth-child(2)').click()`);
  await sleep(200);
  let dl = await evaluate(`window.__downloads`);
  check(dl.length === 1 && /-generated\.(jpg|png)$/.test(dl[0].name) && dl[0].href === 'blob:', 'the old one downloads, named for when and how: ' + JSON.stringify(dl));

  console.log('--- the old one put back');
  await evaluate(`[...document.querySelectorAll('dialog[open] .rt-phist-item')][1].querySelector('.rt-phist-btns button').click()`);
  await sleep(400);
  h = await history();
  check(h[1].on && !h[0].on, 'the generated one is on the sheet now');
  await evaluate(`document.querySelector('dialog[open]').close()`); await sleep(200);
  check(/Corruption: Tainted/.test(await due()), 'and the plate says what changed since it again');
  await click('[aria-label="Download portrait"]'); await sleep(150);
  dl = await evaluate(`window.__downloads`);
  check(dl.length === 2 && /-generated\.jpg$/.test(dl[1].name) && dl[1].href === 'data:', 'the plate downloads the one on the sheet: ' + dl[1].name);

  console.log('--- one let go');
  await evaluate(`window.confirm = () => true; true`);
  await click('[aria-label="Portrait history"]');
  await waitFor(`document.querySelectorAll('dialog[open] .rt-phist-item').length === 2`);
  check(await evaluate(`[...document.querySelectorAll('dialog[open] .rt-phist-item')][1].querySelector('.rt-phist-btns button:nth-child(3)').disabled`), 'the one on the sheet cannot be deleted');
  await evaluate(`[...document.querySelectorAll('dialog[open] .rt-phist-item')][0].querySelector('.rt-phist-btns button:nth-child(3)').click()`);
  check(await waitFor(`document.querySelectorAll('dialog[open] .rt-phist-item').length === 1`), 'the evolved one is gone');
  await evaluate(`document.querySelector('dialog[open]').close()`); await sleep(200);

  console.log('--- a reload: the sheet keeps its portrait, the browser its history');
  await sleep(1200);                          // the autosave
  await send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(2000);
  if (!(await evaluate(`!!document.querySelector('.rt-portrait')`))) { await evaluate(`document.querySelectorAll('.rt-step')[7]?.click()`); await sleep(700); }
  check(await avatar() !== null, 'the portrait is still on the sheet');
  check(/Corruption: Tainted/.test(await due()), 'and still knows what it was made from');
  await click('[aria-label="Portrait history"]');
  check(await waitFor(`document.querySelectorAll('dialog[open] .rt-phist-item').length === 1`), 'the history is still there');

  const errs = b.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  check(errs.length === 0, 'no errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) {
  failed = true; console.log('  FAIL', e.stack || e.message);
} finally {
  await b.close();
}
process.exit(failed ? 1 : 0);
