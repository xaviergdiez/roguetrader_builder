// Builds the battle-map floor-texture prompt.
//
// The GM describes the ground in their own words; the FIXED clauses below are
// wrapped around that description, never replaced by it. So the thing that
// keeps the set coherent is still enforced here in code — flat top-down,
// evenly lit, no grid of its own, mid values, nothing that must stay upright
// (see TEXTURES.md) — while what is ON the ground is theirs to say.
//
// A NOTE ON WHAT THIS GIVES UP. The portrait endpoint next door assembles its
// prompt entirely from the character sheet, so a signed-in caller cannot turn
// the owner's Gemini key into a general-purpose image generator. Accepting a
// description gives that up: the wrapper constrains the SHOT, not the
// subject. It is behind sign-in and the description is length-capped, which
// is the limit of what can be done here — the real control is
// OWNER_EMAIL, so that signing in is not open to the world.
//
// The environment and condition lists are kept as starting points: they fill
// the box rather than restrict it.
//
// Pure, and outside /api so Vercel does not count it against the function cap.
// (It reads the prop catalogue from src/props.js, which imports nothing.)
// See mapprompt.check.mjs.

import { PROP_SHEETS, propTypeById } from '../src/props.js';

const E = (id, name, surface, detail) => ({ id, name, surface, detail });

export const ENVIRONMENTS = [
  E('jungle', 'Death world jungle',
    'dense equatorial jungle floor, wet leaf litter over dark soil',
    'strangling roots, rotting fronds, standing water, creeper vines over a broken rockcrete slab'),
  E('desert', 'Desert waste',
    'wind-scoured desert hardpan and drift sand',
    'ridged dunes, cracked pan, half-buried ferrocrete debris, dust drifted over an old roadway'),
  E('ice', 'Ice shelf',
    'glacial ice sheet over frozen rock',
    'pressure ridges, meltwater refrozen in sheets, snow drifted in the lee of buried wreckage'),
  E('hive', 'Hive underlevels',
    'hive-bottom street level, stained rockcrete and riveted steel plate',
    'drainage grates, pipework, fused cabling, refuse packed into the gutters, hazard striping'),
  E('ship', 'Voidship deck',
    'the armoured deck plating of an Imperial voidship',
    'oversized rivets, mismatched replacement panels, brass inlay, stencilled litanies worn illegible'),
  E('ash', 'Ash waste',
    'volcanic ash waste, fine grey drift over fractured basalt',
    'wind-carved ripples, slag clinker, the rusted ribs of something that broke down and was left'),
  E('cave', 'Cavern floor',
    'a natural rock cavern floor, damp and uneven',
    'flowstone, rubble, mineral staining, pooled water in the low ground'),
  E('marsh', 'Fen and marsh',
    'brackish marsh, peat and standing water',
    'reed beds, sunken timber, algal scum, a half-submerged ferrocrete footing'),
  E('agri', 'Agri-world ground',
    'ploughed agri-world soil in worked rows',
    'crop stubble, irrigation channels, tractor ruts baked hard, blight at the margins'),
  E('forge', 'Forge-world floor',
    'a forge-world manufactorum floor, oil-dark and scarred',
    'swarf and cable runs, inspection plates, coolant staining, scorch marks around a machine footing'),
  E('tundra', 'Frozen tundra',
    'frozen tundra, hard ground under thin snow',
    'frost-heaved stone, dead scrub, wind-scoured ice in the hollows'),
  E('ruin', 'Ruined settlement',
    'the rubble-strewn floor of a bombed-out settlement',
    'shattered rockcrete, twisted rebar, broken glass, drifts of pulverised masonry'),
  E('woodland', 'Woodland floor',
    'temperate woodland floor, leaf mould and moss over dark loam',
    'fallen branches, exposed roots, fern clumps, toadstools, a moss-covered ferrocrete marker stone'),
  E('chapel', 'Chapel flagstones',
    'worn grey flagstones of an Imperial chapel floor, polished smooth by pilgrims',
    'candle wax drips, incense ash, cracked plain tomb slabs set flush, a worn brass inlay band')
];

export const environmentById = (id) =>
  ENVIRONMENTS.find((e) => e.id === id) || null;

const C = (id, name, phrase) => ({ id, name, phrase });

// Conditions are additive weather and damage, not new environments. Each has
// to make sense on any of the surfaces above, or the two combine into
// something the model cannot picture.
export const CONDITIONS = [
  C('none', 'As it stands', ''),
  C('flooded', 'Flooded', 'standing water pooled across it, reflecting flat grey light'),
  C('burning', 'Burnt over', 'scorched and burnt over, ash and charred debris, heat-cracked ground'),
  C('overgrown', 'Overgrown', 'reclaimed by growth, roots and creeper forcing through every seam'),
  C('frozen', 'Frozen over', 'glazed in ice, snow packed into every hollow'),
  C('battle', 'Fought over', 'cratered and shell-torn, spent casings and blast scarring'),
  C('derelict', 'Long abandoned', 'dust-layered and undisturbed, everything settled and still'),
  C('irradiated', 'Irradiated', 'chemically bleached and stained, nothing living on it')
];

export const conditionById = (id) =>
  CONDITIONS.find((c) => c.id === id) || null;

/* The fixed part. Every clause here earns its place against a real failure:

   - "top-down orthographic", "no perspective": it is a floor. A floor shot at
     an angle tiles into a floor that leans.
   - "seamless tiling": it repeats across the whole deck.
   - "even flat lighting, no cast shadows, no highlights": a bright spot
     repeats and reads as a lighting fault rather than as the ground.
   - "no grid": the app draws the grid, calibrated to the table. A texture
     with its own grid fights it and the two will never line up.
   - "no text, no logos, no insignia": lettering tiles into an obvious repeat
     and hands the eye a grid of its own.
   - "mid-tone values": tokens, templates and the grid are drawn over this.
     Pure black loses the walls, pure white glares on a projector. */
/* The fixed parts, and the ORDER is the point. The portrait prompt next door
   leads with the medium and the quality — "A cinematic, highly detailed
   photorealistic render in the grimdark aesthetic of Warhammer 40,000" — and
   only then says what is in the picture. An earlier version of this file led
   with "top-down orthographic floor texture" and left "photorealistic" to the
   very end, after a run of negations; what came back was illustration, not
   photography. Medium first.

   Every clause after the subject earns its place against a real failure:

   - shot straight down, no perspective, no horizon: it is a floor. A floor
     photographed at an angle tiles into a floor that leans.
   - seamless tiling: it repeats across the whole deck.
   - flat even light, no cast shadows, no highlights: a bright spot repeats
     and reads as a lighting fault rather than as the ground.
   - no grid: the app draws the grid, calibrated to the table. A texture with
     its own grid fights it and the two will never line up.
   - no text, no logos, no insignia: lettering tiles into an obvious repeat
     and hands the eye a grid of its own.
   - mid-tone values: tokens, templates and the grid are drawn over this.
     Pure black loses the walls, pure white glares on a projector.
   - no figures: a battle map is where the miniatures stand. */
const LEAD =
  'A photorealistic, highly detailed overhead photograph of ground, in the grimdark '
  + 'aesthetic of Warhammer 40,000.';

const TAIL = [
  'Physically based materials with fine surface grain and real depth: lived-in,'
  + ' over-built, worn by use and repair rather than by ruin',
  'drab desaturated palette with at most a single hazard-orange or warning-red accent',
  'shot straight down from directly overhead, flat even light, no cast shadows,'
  + ' no highlights, no vignette, seamless tiling',
  'mid-tone values, nothing pure black and nothing pure white',
  'photographic, not illustrated, not painted, not rendered as game art',
  'No text, no lettering, no logos, no insignia, no grid lines, no perspective,'
  + ' no horizon, no figures, no watermark, no border. Square 1:1 image.'
];

export const MAX_DESCRIBE = 600;

const clean = (v) => String(v == null ? '' : v)
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, MAX_DESCRIBE);

/* Takes either a free description, or an environment/condition pair, or both.
   The description leads, because it is the specific thing the GM asked for;
   the list entries fill in behind it when they were used. */
/* ---- the props that stand on that ground ----

   Sixteen tokens — doors, cover, hazards, foliage — asked for as ONE 4x4
   sheet rather than sixteen calls. Three reasons, in order of how much they
   matter:

   1. They have to match each other. Generated separately the crates come back
      in a different light, a different degree of wear and a slightly
      different palette from the pillar beside them, and a deck dressed in
      them looks like a collage. In one image the model is composing a set.
   2. They have to match the floor. The ground's own description is repeated
      here, so the props are of the same place as the surface they stand on.
   3. One image is one call.

   THE ORDER IS LOAD-BEARING. The app slices this sheet by position — cell 0
   is the closed door, cell 4 the crates — so SHEET_SLOTS below must stay in
   step with SPRITE_SLOTS in src/spritesheet.js. They are checked against each
   other in mapprompt.check.mjs; if the lists ever disagree the app cuts the
   fire out of the cell holding the pillar, and nothing else would catch it. */
const SHEET_SLOTS = [
  ['door_closed', 'a heavy closed door, both leaves shut, seen from directly above'],
  ['door_open', 'the same doorway standing open: only the frame and the open threshold,'
    + ' the opening itself empty black so the floor shows through it'],
  ['hatch', 'a small round or octagonal access hatch set flush, closed'],
  ['barrier', 'a low barrier or railing about waist height, running across the cell,'
    + ' the kind a soldier crouches behind and shoots over'],
  ['crates', 'a stack of cargo crates and containers, piled head-high'],
  ['machinery', 'a bank of machinery: pipework, cogitator housings, loose hull plate'],
  ['pillar', 'a single structural pillar or column, massive, part of the building'],
  ['fire', 'an open fire burning on the ground, flame and glowing embers'],
  ['gas', 'a drifting cloud of toxic gas, coloured and semi-transparent'],
  ['energy', 'arcing electrical discharge, raw current over the ground'],
  ['smoke', 'a bank of thick grey smoke, soft-edged and semi-transparent'],
  ['scrub', 'sparse low scrub and small plants, scattered, mostly bare ground between'],
  ['thicket', 'a dense thicket of tall plants, thick enough to hide a man'],
  ['tangle', 'a tangle of creeper and vine across the ground'],
  ['grate', 'a floor grating or vent set into the ground, seen from above'],
  ['wall_low', 'a low broken wall or bench, chest height, running across the cell']
];

export const SHEET_SLOT_ROLES = SHEET_SLOTS.map(([role]) => role);

/* The master token style. The GM's own words, kept verbatim as the fixed
   wrapper, because the sheets that already ship were generated with it and a
   generated set has to sit beside them without looking generated:

     - 100% orthographic 90-degree top-down, which is the only angle that can
       be dropped onto a square of a battle map.
     - photoreal render, hyper-detailed materials, grimdark 40K, battle-worn,
       rim lighting.
     - pitch-black background, which is what makes the token cuttable: the app
       turns that black into transparency (see src/spritesheet.js).
     - NO token frame, coin border, medallion ring or miniature base. Every
       one of those is a thing image models add unasked to anything called a
       "token", and every one of them is a ring of plastic around a crate.
     - no perspective tilt, no isometric, no front-facing portrait, no cartoon
       or pixel art. */
const SHEET_STYLE = [
  'A 4x4 grid of 16 separate objects on one square image, each object centred in its'
  + ' own cell with even spacing, every cell filled, no object touching another',
  '100% orthographic 90-degree top-down overhead view of each object, as laid on a'
  + ' tabletop battle map',
  'photorealistic 3D render, hyper-detailed physically based materials, 4K texture'
  + ' detail, grimdark Warhammer 40,000, battle-worn and over-built, specular metallic'
  + ' highlights, dramatic rim lighting',
  'every object isolated on a seamless solid pitch-black background, pure #000000,'
  + ' with no shadow cast onto the background',
  'No circular token frame, no coin border, no medallion ring, no plastic miniature'
  + ' base, no disc base, no cell borders, no grid lines, no dividing lines between'
  + ' cells, no text, no lettering, no numbering, no watermark.',
  'No 3D perspective tilt, no isometric angle, no front-facing or side-on view —'
  + ' every object must be seen from 100% directly overhead.',
  'Not 2D cartoon art, not pixel art, not low-poly, not anime illustration.'
];

/* The sentence that ties a sheet to its ground: the same description the floor
   was made from, so the objects belong to it. `fallback` is the environment a
   sheet falls back on when nothing is said, because that depends on what is on
   the sheet: a jungle is the default for everyday props, and the wrong place
   for a ship's terminals. */
function settingSentence(src, fallback = ENVIRONMENTS[0]) {
  const describe = clean(src.describe);
  const env = environmentById(src.environment);
  const cond = conditionById(src.condition);
  const place = describe || (env ? `${env.surface}, ${env.detail}` : null)
    || `${fallback.surface}, ${fallback.detail}`;
  return [
    `Every object belongs to this place and is built of its materials: ${place}`,
    cond && cond.phrase ? cond.phrase : null
  ].filter(Boolean).join(', ') + '.';
}

export function buildSpritesPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const setting = settingSentence(src);

  const list = 'Reading left to right, top to bottom, the sixteen cells are: '
    + SHEET_SLOTS.map(([, text], i) => `(${i + 1}) ${text}`).join('; ') + '.';

  return [SHEET_STYLE[0] + '.', setting, list, SHEET_STYLE.slice(1, 4).join(', ') + '.',
    ...SHEET_STYLE.slice(4)].join(' ');
}

/* ---- the prop library, painted ----
   The 32 props of src/props.js as two 4x4 sheets, asked for by position the
   same way as the sheets above and cut the same way. A long prop is asked to
   lie left to right across the middle of its cell, because the map fits each
   cell into a square the size of the prop's longer side. */
export function buildPropSheetPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const sheet = src.sheet === 1 ? 1 : 0;
  const ids = PROP_SHEETS[sheet];
  const list = 'Reading left to right, top to bottom, the sixteen cells are: '
    + ids.map((id, i) => {
      const t = propTypeById(id);
      const long = t.w / t.h >= 1.6 || t.h / t.w >= 1.6;
      return `(${i + 1}) ${t.paint}${long ? ', lying left to right across the middle of its cell' : ''}`;
    }).join('; ') + '.';
  return [SHEET_STYLE[0] + '.', settingSentence(src, environmentById('ship')), list,
    SHEET_STYLE.slice(1, 4).join(', ') + '.', ...SHEET_STYLE.slice(4)].join(' ');
}

/* ---- the equipment that stands on the deck ----

   A second 4x4 sheet, for what the map gained after the first sixteen: the
   terminals the party works, the turrets that watch a corridor, the vent, the
   shrine, the fuel tanks, the warp and the places the air goes. It is asked
   for the same way and for the same reasons as the first (one image so they
   match, the ground's own description so they belong to it) and is cut by
   position, so FIXTURE_SLOTS below must stay in step with FIXTURE_SLOTS in
   src/spritesheet.js. mapprompt.check.mjs holds them to each other.

   THREE THINGS THIS SHEET HAS TO SAY THAT THE FIRST DID NOT.

   1. Dark is not black. The sheet is keyed: pure black becomes transparent
      (see src/spritesheet.js). That is right for the gaps in a railing and
      wrong for a vent shaft, a hull breach or a warp rift, whose dark middle is
      the point of them and would be cut out and show the deck through a hole
      that is not a hole. Only the open airlock is allowed a true #000 opening,
      and it is allowed it for that reason. Everything else dark is said to be a
      very dark colour, never pure black.
   2. Light. A screen, a sensor eye, a lamp and the warp are lit by their own
      light, so they are asked to glow against the black. Without it the three
      terminals come back as three grey boxes and the one thing that tells them
      apart, the colour of the screen, is lost.
   3. Which way is up. The map turns a turret to its facing and draws a
      terminal against a wall, so the picture must have a known front: barrels
      straight up, screens toward the bottom of the cell. */
const FIXTURE_SLOTS = [
  ['terminal_locked', 'a cogitator terminal: a squat armoured console on a plinth with a slanted screen'
    + ' and a rune-keyboard, the screen showing a steady red glow, locked, the screen edge toward the'
    + ' bottom of the cell'],
  ['terminal_open', 'the same terminal accessed: the screen alight in a steady green data-glow,'
    + ' status lamps green'],
  ['terminal_dead', 'the same terminal burnt out: the casing scorched black, the screen cracked and dark,'
    + ' scorched cabling spilling out and a thin wisp of smoke rising'],
  ['turret', 'a sentry gun turret: a squat armoured mount on a round rotating base carrying one heavy'
    + ' stubber with a belt feed, the barrel pointing straight up toward the top of the cell, a small'
    + ' red sensor eye lit on the housing'],
  ['turret_off', 'the same sentry turret powered down: the sensor eye dark, the barrel still pointing'
    + ' straight up toward the top of the cell, dust-grey and lifeless'],
  ['shrine', 'a small Imperial shrine: a stepped stone altar with an aquila icon, votive candles'
    + ' burning, a servo-skull and a scatter of prayer scrolls, touches of gold and wax-white'],
  ['vent', 'the mouth of a crawlway: a square maintenance duct opening set into the floor with its'
    + ' grille hinged back, the shaft below in deep shadow'],
  ['tanks', 'a cluster of three cylindrical promethium fuel tanks seen from above as round domed lids'
    + ' with valves and pressure gauges, hazard chevrons painted on, linked by pipework'],
  ['rift_a', 'a warp rift: a ragged tear in reality laid across the floor, its edges crackling with'
    + ' violet, magenta and sick green light, the plating cracked and warped around it, the core a deep'
    + ' indigo'],
  ['rift_b', 'a second, different warp rift of the same kind: a long jagged slit with licking tendrils'
    + ' of colour and small drifting motes of light, the core a deep indigo'],
  ['airlock_closed', 'a vacuum airlock door, sealed: a heavy circular pressure hatch in a'
    + ' hazard-striped frame, amber warning lamps lit and a pressure gauge'],
  ['airlock_open', 'the same airlock cycled open: only the frame and the open threshold, the opening'
    + ' itself empty pure black so the floor shows through it'],
  ['breach', 'a hull breach: a ragged hole torn through the plating, the plate peeled back in jagged'
    + ' petals, the hole showing open space as a very dark navy with a few faint stars'],
  ['radiation', 'a ruptured isotope canister leaking radiation: a cracked lead-lined cylinder on its side,'
    + ' a sickly yellow-green glow seeping from the break'],
  ['zero_g', 'a dead gravity plate: a cracked deck panel with its coil exposed and scorched, loose bolts,'
    + ' a spanner and scraps of debris drifting just above it, each trailing a faint streak'],
  ['torpedo_breach', 'a boarding torpedo that has punched through the hull: its blunt armoured nose and'
    + ' open assault ramp jammed into torn plating, petals of buckled metal around it, scorch marks']
];

export const FIXTURE_SLOT_ROLES = FIXTURE_SLOTS.map(([role]) => role);

const FIXTURE_NOTES = [
  'These are fixed pieces of ship or station equipment and hazards, not creatures or people',
  'anything that glows, such as a screen, a sensor eye, a lamp or the warp, is lit by its own light'
  + ' and glows brightly against the black',
  'only the open airlock may have a pure #000000 opening; every other dark interior, the vent shaft,'
  + ' the warp core, the breach and any cracked screen, is a very dark colour and never pure black,'
  + ' so that it stays solid',
  'every turret barrel points straight up the image and every terminal screen faces the bottom of its cell'
];

export function buildFixturesPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  // Nothing said is a ship's deck, which is where these stand, not the jungle
  // the everyday props fall back on.
  const setting = settingSentence(src, environmentById('ship'));

  const list = 'Reading left to right, top to bottom, the sixteen cells are: '
    + FIXTURE_SLOTS.map(([, text], i) => `(${i + 1}) ${text}`).join('; ') + '.';

  return [SHEET_STYLE[0] + '.', setting, list, FIXTURE_NOTES.join('; ') + '.',
    SHEET_STYLE.slice(1, 4).join(', ') + '.', ...SHEET_STYLE.slice(4)].join(' ');
}

/* ---- the wreckage a hit leaves ----

   Four heaps on a 2x2 sheet, one sheet for each ground, in the ground's own
   materials: what lies on a compartment the ship plan marks damaged or
   destroyed (src/shipstate.js). Four and not sixteen because they are drawn
   a square each, and four is enough for a field of them not to look stamped
   when the map also turns each one (src/spritesheet.js spriteTurn).

   Asked for the way the prop sheets are, with three things of its own: the
   wreckage lies on NOTHING (black between the pieces, so the floor of the
   deck shows through when it is keyed), nothing in it is burning (fire is a
   hazard of its own, laid beside it), and there are no bodies in it.
   WRECK_SLOTS here must stay in step with WRECK_SLOTS in src/spritesheet.js;
   mapprompt.check.mjs holds them to each other. */
const WRECK_SLOTS = [
  ['wreck_rubble', 'a heap of rubble: broken chunks of the floor and walls of this place, shattered'
    + ' blocks and plate piled in a rough mound'],
  ['wreck_girder', 'a fallen structural girder or beam lying left to right across the middle of'
    + ' the cell, bent where it broke, bolts and small fragments round it'],
  ['wreck_plate', 'a pile of torn, buckled wall and ceiling panels, twisted sheets with ripped edges,'
    + ' snapped cabling spilling from under them'],
  ['wreck_scatter', 'a loose spread of smaller wreckage across the cell: shards, broken fittings,'
    + ' snapped pipe and cable ends, grit']
];
export const WRECK_SLOT_ROLES = WRECK_SLOTS.map(([role]) => role);

const WRECK_NOTES = [
  'This is the wreckage of this very place after an explosion and a collapse, scorched and'
  + ' battle-damaged, the same materials and colours as the floor and walls it fell from',
  'each heap lies on nothing: the pure black background shows in the gaps between the pieces,'
  + ' with no floor, no ground and no rug under any heap',
  'nothing is burning: no flame, no glow, no smoke',
  'no people, no bodies, no bones, no creatures'
];

export function buildWreckagePrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const setting = settingSentence(src, environmentById('ship'));
  const list = 'Reading left to right, top to bottom, the four cells are: '
    + WRECK_SLOTS.map(([, text], i) => `(${i + 1}) ${text}`).join('; ') + '.';
  return ['A 2x2 grid of 4 separate heaps of wreckage on one square image, each heap centred in its own'
    + ' quarter with even spacing, every quarter filled, no heap touching another.',
  setting, list, WRECK_NOTES.join('; ') + '.',
  SHEET_STYLE.slice(1, 4).join(', ') + '.', ...SHEET_STYLE.slice(4)].join(' ');
}

export function buildTexturePrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const describe = clean(src.describe);
  const cover = clean(src.cover);
  const env = environmentById(src.environment);
  const cond = conditionById(src.condition);

  // Nothing said at all still produces a usable floor rather than billing for
  // an empty request.
  const ground = describe || (env ? `${env.surface}, ${env.detail}` : null)
    || `${ENVIRONMENTS[0].surface}, ${ENVIRONMENTS[0].detail}`;

  const subject = [
    `The ground is ${ground}`,
    cover ? `scattered across it: ${cover}` : null,
    // 'none' carries an empty phrase and drops out rather than adding a comma.
    cond && cond.phrase ? cond.phrase : null
  ].filter(Boolean).join(', ') + '.';

  // The prohibitions are their own sentence; run into the list with a comma
  // they read as a mid-sentence aside and get weighted like one.
  const body = TAIL.slice(0, -1).join(', ') + '.';
  return [LEAD, subject, body, TAIL[TAIL.length - 1]].join(' ');
}

/* ---- the void chart's tokens ----

   A third 4x4 sheet, for the void chart: the worlds, the rocks, the wrecks,
   the ships and what they launch, and the warp. Asked for and cut the same way
   as the other two, so VOID_SHEET_SLOTS must stay in step with VOID_SLOTS in
   src/spritesheet.js; mapprompt.check.mjs holds them to each other.

   WHAT SPACE CHANGES.

   1. A world has a night side, and a night side is black, and the sheet's
      black is cut out: the stars would show through half of every planet. So
      every world is asked for whole and evenly lit, a full disc, and the chart
      shades it toward its own star when it draws it (VoidMap.jsx).
   2. The master style's rim lighting turns a planet into a crescent, so the
      render clause here is the master's without it.
   3. Which way is forward. The chart turns a ship, a salvo and a squadron to
      its course, so every one of them points up the cell. */
const VOID_SHEET_SLOTS = [
  ['world_rocky', 'a barren rocky world seen whole as a perfect round disc: cratered grey-brown rock and'
    + ' dust plains, cracked highlands, no atmosphere'],
  ['world_living', 'a jungle death world as a perfect round disc: almost all dense dark-green canopy, a few'
    + ' narrow winding teal seas, ragged storm bands of white cloud and a thin pale-green atmosphere at the rim'],
  ['world_ice', 'a frozen world as a perfect round disc: white and pale-blue ice sheets cut by long crevasse'
    + ' lines, a faint haze at the rim'],
  ['world_hell', 'a volcanic hell-world as a perfect round disc: a cracked charcoal-red crust with rivers and'
    + ' lakes of glowing orange lava'],
  ['gas_giant', 'a gas giant as a perfect round disc: nearly colourless, broad bands of pale silver-grey and'
    + ' white cloud curling into each other, small white storm eddies along the band edges and no large spot'],
  ['moon', 'a small airless moon as a perfect round disc: pale grey dust and overlapping craters in an'
    + ' invented pattern'],
  ['asteroid', 'one large asteroid: a lumpy, potato-shaped mass of pitted dark rock with a few craters'],
  ['rock', 'a single small jagged chunk of rock and dirty ice, one of the thousands that make up a belt'],
  ['debris', 'a drifting piece of starship wreckage: a torn section of armoured hull plate with buckled ribs,'
    + ' snapped cables and a dead gun turret'],
  ['station', 'a derelict orbital station: a great spoked ring round a central gothic spire, docking arms,'
    + ' its lights almost all dead'],
  ['hulk', 'a space hulk: several wrecked starships of different eras fused into one long misshapen mass,'
    + ' its long axis running up and down the cell'],
  ['ship_imperial', 'an Imperial cruiser: a long gothic warship with a cathedral-like spine, its armoured prow'
    + ' pointing straight up toward the top of the cell, broadside gun decks along both flanks, blue-white'
    + ' plasma drives glowing at the stern toward the bottom'],
  ['ship_raider', 'a pirate raider: a lean, jagged escort-sized warship of scavenged plates and spikes, its prow'
    + ' pointing straight up toward the top of the cell, a red-orange drive glow at the stern'],
  ['torpedoes', 'a salvo of three void torpedoes flying side by side, their armoured noses pointing straight up'
    + ' toward the top of the cell, each trailing a short bright orange drive flame toward the bottom'],
  ['attack_craft', 'a squadron of five small attack craft in an arrowhead formation, every one pointing straight'
    + ' up toward the top of the cell, each with a tiny blue engine glow behind it'],
  ['warp_rift', 'a warp rift: a round swirling vortex of torn reality in violet, magenta and sick green light,'
    + ' crackling at its edges, its core a deep indigo']
];

export const VOID_SLOT_ROLES = VOID_SHEET_SLOTS.map(([role]) => role);

const VOID_RENDER =
  'photorealistic 3D render, hyper-detailed physically based materials, 4K texture detail, grimdark'
  + ' Warhammer 40,000, specular metallic highlights on anything built';

const VOID_NOTES = [
  'Every world is an invented alien world, not a real planet',
  'every world is seen whole and evenly lit from the front, a full disc with no night side, no shadowed'
  + ' crescent and no terminator line',
  'the background is pure #000000, and nothing in any object is pure black: the shadowed side of a rock or'
  + ' a hull is a very dark colour, never #000000, so that it stays solid',
  'drive flames, engine glows, lit windows and the warp glow brightly against the black',
  'every ship, torpedo and attack craft points straight up the image, its engines toward the bottom of its cell'
];

export function buildVoidSpritesPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const describe = clean(src.describe);
  const place = describe || 'a frontier system of the Koronus Expanse under a pale yellow star';
  const setting = `Every object belongs to the same star system and is of the same make: ${place}.`;
  const list = 'Reading left to right, top to bottom, the sixteen cells are: '
    + VOID_SHEET_SLOTS.map(([, text], i) => `(${i + 1}) ${text}`).join('; ') + '.';
  return [SHEET_STYLE[0] + '.', setting, list, VOID_NOTES.join('; ') + '.',
    [SHEET_STYLE[1], VOID_RENDER, SHEET_STYLE[3]].join(', ') + '.', ...SHEET_STYLE.slice(4)].join(' ');
}

/* ---- a whole picture under a map, and that picture moving ----

   Not a floor that tiles: one picture of one whole place, laid under the
   deck or the chart the way an imported battle map is (src/backdrop.js), and
   generated in the shape of what it covers. Then, if the GM wants it, the
   same picture brought to life as a short loop.

   The same bargain as the floors: what is in the picture is the GM's to say,
   the SHOT is fixed here. For a deck that is straight down with no grid and
   nobody standing on it, since the models stand on it. For the void it is the
   sky and nothing in it the chart draws itself: a ship in the backdrop is a
   ship nobody can shoot. */

// What the image model will make, as width:height. The map's own shape is
// matched to the nearest.
export const IMAGE_ASPECTS = ['1:1', '5:4', '4:5', '4:3', '3:4', '3:2', '2:3', '16:9', '9:16', '21:9'];
// What the video model will make. Anything else is cropped to one of these
// before it is sent, by the browser, so the GM sees what moved.
export const VIDEO_ASPECTS = ['16:9', '9:16'];

const ratioOf = (a) => { const [w, h] = String(a).split(':').map(Number); return w / h; };
export function nearestAspect(width, height, allowed = IMAGE_ASPECTS) {
  const w = Number(width), h = Number(height);
  if (!(w > 0) || !(h > 0)) return allowed[0];
  const want = Math.log(w / h);
  let best = allowed[0], gap = Infinity;
  for (const a of allowed) {
    const d = Math.abs(Math.log(ratioOf(a)) - want);
    if (d < gap) { gap = d; best = a; }
  }
  return best;
}
export const aspectRatio = ratioOf;

export const BACKDROP_TARGETS = ['deck', 'void'];
const targetOf = (t) => (t === 'void' ? 'void' : 'deck');

export function buildBackdropPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const describe = clean(src.describe);
  const aspect = IMAGE_ASPECTS.includes(src.aspect) ? src.aspect : '16:9';
  if (targetOf(src.target) === 'void') {
    const sky = describe || 'a dense field of small sharp stars over faint drifting nebulae in dusty violet and rust';
    return [
      'A photorealistic deep-space astrophotograph in the grimdark aesthetic of Warhammer 40,000, made to lie'
      + ' under a tabletop void-combat chart.',
      `The view is ${sky}.`,
      'Seen face-on as one flat backdrop with no horizon and no foreground, dark overall so the chart’s own'
      + ' markings read over it but never flat black: the deep sky carries faint colour and dust, the stars small'
      + ' and sharp, no lens flare and no glare.',
      `No ships, no stations, no asteroids in the foreground${describe ? '' : ', no planets, no moons, no suns'},`
      + ` no text, no lettering, no grid lines, no watermark, no border. ${aspect} image.`
    ].join(' ');
  }
  const env = environmentById(src.environment);
  const cond = conditionById(src.condition);
  const place = describe || (env ? `${env.surface}, ${env.detail}` : null)
    || `${ENVIRONMENTS[0].surface}, ${ENVIRONMENTS[0].detail}`;
  /* With the deck's own plan sent beside the prompt (a black and white image,
     framed as the picture will be), the picture is laid out on it, so a
     corridor in the picture is a corridor on the deck. The plan is an image,
     never words in the prompt: the shot's rules above stay as they are. */
  const onPlan = src.masked === true ? [
    'The attached black and white image is this place\u2019s floor plan, seen from directly above with exactly the'
    + ' same framing as the picture: white is open floor, black is solid wall, rock or nothing. Lay the place out on'
    + ' it exactly: every room, corridor and doorway where the plan is white, walls and solid matter where it is'
    + ' black, nothing open where it is black. Do not draw the plan itself, its outlines, its flat colours or any grid.'
  ] : [];
  return [
    'A photorealistic, highly detailed overhead photograph of one whole location, in the grimdark aesthetic of'
    + ' Warhammer 40,000, made to be a tabletop battle map.',
    ...onPlan,
    [`The place is ${place}`, cond && cond.phrase ? cond.phrase : null].filter(Boolean).join(', ') + '.',
    'Physically based materials with fine surface grain and real depth, lived-in and over-built,'
    + ' drab desaturated palette with at most a single hazard-orange or warning-red accent,'
    + ' shot straight down from directly overhead so every wall and object is seen from above,'
    + ' soft even light with short soft shadows and no vignette, mid-tone values with nothing pure black'
    + ' and nothing pure white, photographic, not illustrated, not painted, not rendered as game art.',
    'No text, no lettering, no logos, no grid lines, no perspective, no horizon, no people, no creatures,'
    + ` no vehicles, no watermark, no border. ${aspect} image.`
  ].join(' ');
}

/* A HANDOUT'S PICTURE (maphandouts.js): what the party finds, as the kind of
   handout it is would show it. The GM says what it is of; the treatment
   comes from the kind. No lettering in it, ever: the model's lettering is
   gibberish, and the handout's own text is where the words go. */
export const HANDOUT_PICTURE_LOOKS = {
  dataslate: 'as an image recovered from a damaged data-slate: a cold green cast, faint scan lines, slight pixel decay at the edges',
  vox: 'as a still from a vox-pict recording: grainy, amber-tinted, a little smeared by interference',
  astropath: 'as a psychic vision an astropath would receive: dreamlike and symbolic, edges dissolving into violet light and shadow',
  pict: 'as a pict-capture: a grainy surveillance still in desaturated grey-green, hard contrast, a little out of focus',
  missive: 'as an illuminated miniature from an Imperial document: ink and gold leaf on aged parchment, Gothic and severe'
};
export const HANDOUT_ASPECTS = ['1:1', '4:3', '3:4', '16:9', '9:16'];

export function buildHandoutPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const describe = clean(src.describe) || 'a battered object of unknown purpose, lying where it was dropped';
  const look = HANDOUT_PICTURE_LOOKS[src.handoutKind] || HANDOUT_PICTURE_LOOKS.pict;
  const aspect = HANDOUT_ASPECTS.includes(src.aspect) ? src.aspect : '4:3';
  return [
    'A picture handed to the players of a tabletop roleplaying game set in the grimdark world of Warhammer 40,000:'
    + ' something they have found aboard a voidship, a station or a world.',
    `It shows ${describe}.`,
    `Shown ${look}.`,
    'Drab, over-built and lived-in, never clean or heroic.',
    `No text, no lettering, no numbers, no logos, no watermark, no border, no frame. ${aspect} image.`
  ].join(' ');
}

/* The picture is sent as the first frame AND the last, which is what makes
   the clip loop: the model is asked to get from the picture back to the
   picture. Everything else here is about keeping it a map. A camera that
   drifts by a square has moved every wall off the grid, so it is told,
   several ways, to stay put. */
export const VIDEO_SECONDS = 8;

export function buildVideoPrompt(input) {
  const src = input && typeof input === 'object' ? input : {};
  const describe = clean(src.describe);
  const isVoid = targetOf(src.target) === 'void';
  const motion = describe || (isVoid
    ? 'the nebula gas drifts and curls slowly, the stars twinkle faintly, distant dust glimmers'
    : 'lamps and screens flicker, smoke and steam drift, a few sparks fall, water or heat shimmers where there is any');
  return [
    `Bring this exact ${isVoid ? 'deep-space photograph' : 'overhead battle-map photograph'} to life in a single`
    + ' continuous, unbroken shot with no scene cuts.',
    'The camera is locked off and never moves: no pan, no tilt, no zoom, no shake. The framing, the layout and'
    + ` every ${isVoid ? 'star and cloud' : 'wall and object'} stay exactly where they are.`,
    `Only slow, subtle ambient motion: ${motion}.`,
    'The last frame matches the first, so the clip loops without a seam.',
    `Nothing new appears: no ${isVoid ? 'ships, no planets' : 'people, no creatures, no vehicles'}, no text.`,
    'Quiet ambient sound only. No dialogue, no music.'
  ].join(' ');
}
