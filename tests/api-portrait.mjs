// A portrait that keeps up with the character: painted from the sheet, and evolved from the last one.
// The real endpoint, with Google's image service stood in for by the simulator (an allowance of 3 a day).
import { peek, check, finish, API } from './lib.mjs';

const gen = (body, cookie = 'sid=SIM1') => fetch(API + '/api/generate-avatar', {
  method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body)
}).then(async (r) => ({
  status: r.status, type: r.headers.get('content-type') || '',
  prompt: decodeURIComponent(r.headers.get('x-prompt') || ''),
  json: (r.headers.get('content-type') || '').includes('json') ? await r.json() : null
}));
const used = async () => {
  const keys = (await peek('')).filter((k) => k.startsWith('rt:quota:images:u1:'));
  return keys.length ? Number(await peek('k=' + encodeURIComponent(keys[0]))) : 0;
};
const sheet = {
  name: 'Ilsa Vane', career: 'Arch-Militant', homeWorld: 'Hive World',
  gear: ['Good Bionic Arm', 'Light Power Armour', 'Hellgun'],
  sheet: { wounds: { taken: 9, max: 14 }, corruption: 35, rank: 5 }
};
const PIC = Buffer.from('the portrait on the sheet, as far as the simulator knows').toString('base64');

console.log('--- painted from the sheet, not only the origin path');
let r = await gen(sheet);
check(r.status === 200 && r.type.startsWith('image/'), 'a portrait comes back');
check(/Augmetics: one arm replaced by a finely made bionic limb/.test(r.prompt) && /light power armour/.test(r.prompt),
  'with the bionic arm and the power armour in the prompt');
check(/badly wounded/.test(r.prompt) && /unhealthy pallor/.test(r.prompt), 'and the wounds and the taint');
let last = await peek('lastImage=1');
check(last && last.parts === 1 && last.image === null, 'asked with words alone');

console.log('--- the same portrait, later: the old picture goes with the request');
r = await gen({ ...sheet, base: { image: PIC, mime: 'image/jpeg' },
  since: { augmetics: [{ id: 'bionic-arm', grade: 'Common', n: 1 }], armour: 'flak', rank: 1 } });
check(r.status === 200 && r.type.startsWith('image/'), 'an evolved portrait comes back');
check(/^Edit the attached portrait/.test(r.prompt) && /Keep this exact person/.test(r.prompt), 'asked as an edit that keeps the face');
check(/What has changed since this portrait: The bionic arm is now/.test(r.prompt) && /in place of the flak armour/.test(r.prompt),
  'naming what changed since the old one');
last = await peek('lastImage=1');
check(last && last.parts === 2 && last.image === 'image/jpeg:' + PIC.length, 'and the picture was sent to be edited: ' + JSON.stringify(last && last.image));
check(await used() === 2, 'each one of the day\'s allowance');

console.log('--- what is not a picture is refused before anything is spent');
r = await gen({ ...sheet, base: { image: 'not base64!', mime: 'image/jpeg' } });
check(r.status === 400 && /JPEG, PNG or WebP/.test(r.json && r.json.error), 'junk: 400');
r = await gen({ ...sheet, base: { image: PIC, mime: 'image/gif' } });
check(r.status === 400, 'a GIF: 400');
r = await gen({ ...sheet, base: { image: 'A'.repeat(3_000_004), mime: 'image/jpeg' } });
check(r.status === 400 || r.status === 413, 'too big: ' + r.status);
r = await gen({ ...sheet, base: 'a picture' });
check(r.status === 400, 'not even an object: 400');
check(await used() === 2, 'and none of it counted');
r = await gen({ ...sheet, base: { image: PIC, mime: 'image/jpeg' } }, '');
check(r.status === 401, 'signed out: 401');

console.log('--- an evolution that fails is handed back');
await peek('gemini=fail');
r = await gen({ ...sheet, base: { image: PIC, mime: 'image/png' } });
check(r.status === 502, 'the service failing answers 502');
check(await used() === 2, 'and costs nothing');
await peek('gemini=');
finish();
