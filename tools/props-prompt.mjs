/* Prints the prompt for a ground's PROP sheet, ready to paste into an image model.

     node tools/props-prompt.mjs <theme-id>          # e.g. enginarium
     node tools/props-prompt.mjs                     # lists the grounds still borrowing
     node tools/props-prompt.mjs --environment chapel --condition derelict
     node tools/props-prompt.mjs enginarium --environment woodland
     node tools/props-prompt.mjs --describe "a flooded cargo hold, rusted plate"

   --environment, --condition and --describe work as they do in
   tools/fixtures-prompt.mjs. With a theme, an environment or a description
   given on the command line dresses the sheet instead of the theme's own
   words (a description leads in buildSpritesPrompt, so the theme's is left
   out); a condition is added to whichever is used.

   Sixteen props (doors, a hatch, barriers, crates, machinery, a pillar, fire,
   gas, current, smoke, foliage, a grate, a low wall) in one 4x4 image, made of
   the ground's own materials so they belong on it. Save what comes back as
   art/sprites/<Sheet>_sprite.jpg (the sheet name is SHEET_FOR_THEME in
   src/spritesheet.js), run tools/slice-sprites.mjs, and take the ground out of
   TOKENS_BORROWED. The prompt is the app's own (buildSpritesPrompt in
   lib/mapprompt.js), so this prints what the in-app generator would ask. */
import { buildSpritesPrompt } from '../lib/mapprompt.js';
import { MAP_THEMES } from '../src/battlemap.js';
import { SHEET_FOR_THEME, TOKENS_BORROWED } from '../src/spritesheet.js';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : undefined;
};
const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const environment = flag('environment');
const condition = flag('condition');
const describe = flag('describe');
const id = positional[0];
const theme = MAP_THEMES.find((t) => t.id === id);
const themeWords = theme ? `${theme.subtitle.toLowerCase()}; ${theme.desc.replace(/[.\s]+$/, '')}` : undefined;
if (environment || condition || describe) {
  if (id && !theme) { console.error(`No ground called ${id}.`); process.exit(1); }
  // What the command line names leads; the theme's words only fill in when
  // nothing else describes the place.
  console.log(buildSpritesPrompt({
    describe: describe || (environment ? undefined : themeWords),
    environment,
    condition
  }));
  process.exit(0);
}
if (!theme) {
  console.log('Grounds still wearing another’s props, and their sheet files:');
  for (const [t, lender] of Object.entries(TOKENS_BORROWED)) {
    console.log(`  ${t.padEnd(16)} (borrows ${lender})  ->  art/sprites/${SHEET_FOR_THEME[t]}_sprite.jpg`);
  }
  process.exit(id ? 1 : 0);
}
console.log(buildSpritesPrompt({ describe: themeWords }));
