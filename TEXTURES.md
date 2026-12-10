# Battle map textures

How a generated image becomes a map theme, and what it has to look like to
belong beside the ones already there.

A theme is one floor texture plus five numbers. The texture is a tiling image
of the **ground seen from directly above**; the numbers say how the app draws
over it.

---

## Two ways in

**From inside the app**, which is the one a GM uses: **Ground** on the battle
map's toolbar opens a window. Describe the ground and the terrain and cover on
it in your own words, **Generate**, and judge the result in the preview — which
is tiled 2x2 on purpose, because a floor is judged on how it repeats and a
single copy hides every seam. **Generate again** until it is right, then name
it and **Save to my grounds**: it joins the ground picker beside the nine built
in, and this deck switches to it.

Nothing is written to the deck until you save, because the first attempt is
rarely the one you keep. **Try it on this deck** puts a preview on the map
without saving it.

It goes through `/api/generate-texture` — the same Gemini key and the same
shape as the portrait endpoint — and the result is shrunk client-side and kept
on the saved record as a data URL. No build, no deploy: a fen generated for
tonight is usable tonight.

**The fixed clauses are wrapped around your description, never replaced by
it.** `lib/mapprompt.js` adds the shot, the lighting, the palette and the
prohibitions; what is ON the ground is yours to say. So the rules below are
still enforced in code rather than left to whoever is typing.

What that gives up, stated plainly: the portrait endpoint next door builds its
prompt entirely from the character sheet, so a signed-in caller cannot turn the
owner's Gemini key into a general-purpose image generator. Accepting a
description gives that up — the wrapper constrains the shot, not the subject.
Sign-in and a 600-character cap are the limit of what the code can do about it;
the real control is setting `OWNER_EMAIL`, so signing in is not open to anyone.

**The five numbers are read off the image.** A GM who just described a ground
should not then be asked for a grid colour and a wash, so `themeNumbersFor()`
derives them from the generated floor's average — a dark grid on a bright
floor and a pale one on a dark floor, less knock-back where the deck is
already bright. Switch theme afterwards if you want a built-in's numbers
instead.

**By uploading one.** **Ground → Upload a floor…** takes an image of your own
through the same preview and the same save. It is cropped to the middle and
stored at 512px so it sits beside the built-in nine, and it tells you what it
did rather than changing your file silently.

The shape is the thing worth knowing: a map texture **tiles**, which is the
whole difference between it and a picture. The two files people reach for are
a photo (4:3) and a screenshot (16:9), and both repeat as a letterboxed band
unless they are cropped square. Anything with a horizon in it tiles into a
wall. *Crop to square* is on by default for that reason; turn it off only if
the image is already a tile.

**From the command line**, for a texture that is to ship with the app as one
of the built-in themes:

## The pipeline

1. **Generate** a 1024² or larger square image, using the prompt skeleton
   below.
2. **Install it.** `scripts/add-map-texture.sh <image> <theme-id> [crop-px]`
   — resamples to 1024, encodes at q85, writes `public/maps/<theme-id>.jpg`.
   The third argument trims the bottom, which is where generators put their
   watermark. Tiled, one watermark becomes a grid of them.
3. **Register the theme** in `src/battlemap.js`, in `MAP_THEMES`.
4. **`node src/battlemap.check.mjs`.** It fails if the file is missing, under
   20KB, or over 900KB.

### A floor that is already made

`node tools/add-floor.mjs <image> <theme-id> [--blend]` does step 2 with two
things the shell script cannot: it **measures the seam** across both wraps
(`lib/seam.js`: the jump from the last column back to the first, against the
jumps between neighbouring columns inside the image; 1.6 and under tiles
cleanly), and with `--blend` it **cross-fades the edges** of a floor whose seam
is worse, a twentieth of the tile wide, so the wrap becomes a step the image
already takes. It also prints the five numbers `themeNumbersFor()` would pick,
to start the theme's entry from. `--check` measures without installing.

The eight ship's decks added in November 2026 (Command Deck to Medicae Ward)
came in this way, from `art/sprites/floors`; three of them needed `--blend`.

### Props for a new ground

Every ground has its own sheet of sixteen props (`SHEET_FOR_THEME` in
`src/spritesheet.js`). Until it is made, a ground wears the props of the
nearest shipped set (`TOKENS_BORROWED`), and the check holds that a lender has
a set of its own. `node tools/props-prompt.mjs` lists the grounds still
borrowing; `node tools/props-prompt.mjs <theme-id>` prints the prompt for its
sheet, built from the ground's own description. Save the image as
`art/sprites/<Sheet>_sprite.jpg`, run `node tools/slice-sprites.mjs`, and take
the ground out of `TOKENS_BORROWED`, which the slicer reminds you to do.

### Why 1024 and not more

The texture *tiles*. At a normal px/square a 1024 tile already covers the
whole canvas once, and what a 2048 version buys is sub-panel detail and
label text — decor on a floor that then gets a wash and a grid drawn over
it. It would be paid for on every session load, by a GM who is usually
projecting over someone else's wifi. 1024/q85 lands at 300–480KB, which is
where every deck in the set sits.

---

## What the image has to be

- **Top-down, flat, no perspective.** It is a floor. A photograph taken at an
  angle tiles into a floor that leans.
- **Evenly lit.** A bright spot or a cast shadow repeats across the deck and
  reads as a lighting fault rather than as the floor.
- **No grid.** The app draws the grid, calibrated to the table. A texture
  with its own grid fights it and the two will never line up.
- **Busy at panel scale, quiet at square scale.** A square is ~34px on
  screen. Detail finer than that turns to noise and then to mush under the
  wash.
- **Mid values, not extremes.** Tokens, templates and the grid are drawn
  over this. Pure black loses the walls; pure white glares on a projector
  and washes out the overlays.
- **Nothing that must stay upright.** Lettering and logos tile into an
  obvious repeat and give the eye a grid of their own.

---

## The five numbers

| Field | What it is |
| :-- | :-- |
| `grid` | The grid line colour. It has to read **on the floor**, so a pale deck takes a dark line and a dark deck a bright one. |
| `accent` | The hairline along derived walls, and the cone/beam edges. Pick it out of the texture, not off a colour wheel. |
| `fallback` | The flat colour painted if the file 404s. The texture's average, roughly. |
| `wash` | How far the deck is knocked back before the grid and the overlays are drawn, 0–0.5. A dim cluttered plate takes the full `0.25`; a scrubbed bright deck takes `0.14` or it just goes grey. |
| `gridAlpha` | How hard the grid is drawn, 0.1–1. A dark line over a bright floor needs more ink than a bright line over a dim one: `0.3` for the dim decks, `0.55` for the bright station. |

Set `wash` and `gridAlpha` by looking at the thing on a map with a few rooms
stamped, not by reasoning about it. The failure mode is a grid you cannot
see from across the table.

---

## The aesthetic

Everything here is 41st-millennium, and the grimdark register is specific:
**lived-in, over-built, and indifferent to whoever is standing on it.** Not
sleek, not clean — except where cleanliness is itself the characterisation,
as with the T'au.

Shared rules, whatever the environment:

- **Human-made things are too heavy for their job.** Plate where sheet would
  do, rivets in rows, structure that is visibly stronger than it needs to be.
- **Everything is old and still in service.** Wear comes from use and
  repair, not from ruin: patches, re-welds, mismatched replacement panels.
- **Ornament is religious, not decorative.** Aquilas, skulls, litanies,
  purity seals — stamped into the structure, not applied to it.
- **Colour is drab, with one saturated note.** Rust, bone, gunmetal,
  oxidised brass, and then a single hazard orange or warning red.
- **No clean geometry on Imperial work.** Panels are irregular, seams do not
  align, nothing was laid out by a designer.

The exceptions earn their contrast. **T'au** is flat composite, soft
chamfers, clean seams and bright light — it reads as alien precisely because
nothing else in the set is maintained. **Eldar** is one continuous curved
surface, no fasteners. **Tyranid** is chitin and secretion: no straight line
anywhere.

---

## Prompt skeleton

Fill the two bracketed parts and keep the rest:

> A photorealistic, highly detailed overhead photograph of ground, in the
> grimdark aesthetic of Warhammer 40,000. The ground is **[SURFACE]**,
> **[DETAIL]**. Physically based materials with fine surface grain and real
> depth: lived-in, over-built, worn by use and repair rather than by ruin,
> drab desaturated palette with at most a single hazard-orange accent, shot
> straight down from directly overhead, flat even light, no cast shadows, no
> highlights, no vignette, seamless tiling, mid-tone values, nothing pure
> black and nothing pure white, photographic, not illustrated, not painted,
> not rendered as game art. No text, no lettering, no logos, no insignia, no
> grid lines, no perspective, no horizon, no figures, no watermark, no
> border. Square 1:1 image.

**The order matters more than the words.** The medium leads. An earlier
version of this opened with "top-down orthographic floor texture" and left
"photorealistic" to the very end, after a run of negations — and what came
back was illustration, not photography. The portrait prompt has always led
with "A cinematic, highly detailed photorealistic render in the grimdark
aesthetic of Warhammer 40,000"; this follows it. Saying what it is *not*
earns its place too: game art is the default register for a 40K prompt, and
it is the wrong one for a floor.

Worked examples for the environments to come:

| Theme | SURFACE | DETAIL |
| :-- | :-- | :-- |
| Jungle | dense equatorial jungle floor, wet leaf litter over dark soil | strangling roots, rotting fronds, standing water, creeper vines over a broken rockcrete slab |
| Desert | wind-scoured desert hardpan and drift sand | ridged dunes, cracked pan, half-buried ferrocrete debris, dust over an old roadway |
| Ice | glacial ice sheet over frozen rock | pressure ridges, meltwater refrozen in sheets, snow drift in the lee of buried wreckage |
| Hive city | hive-bottom street level, stained rockcrete and steel plate | drainage grates, pipework, fused cabling, refuse packed into the gutters, flickering sodium stain |
| Woodland | temperate woodland floor, leaf mould and moss over dark loam | fallen branches, exposed roots, fern clumps, toadstools, a moss-covered ferrocrete marker stone |
| Chapel | worn grey flagstones of an Imperial chapel floor, polished smooth by pilgrims | candle wax drips, incense ash, cracked plain tomb slabs set flush, a worn brass inlay band |

Not every place is a ground. A ground has to tile under rotation and
mirroring (see "How a floor is drawn over"), so anything with a side to it
cannot be one: a shoreline turned a quarter is a chequerboard of beaches. Lay
a coast as two grounds side by side (water against sand), or upload a
finished coastal map as a picture floor. Finished battle maps from elsewhere
are not tiles either, however good: they go in through **Ground → Upload a
floor…**, and **Find the walls in the picture** reads their walls.

Planetside themes are worth saying out loud: the tile and bulkhead tools
still work on them, but a "wall" there is terrain and a "bulkhead" is a
gate or a cave mouth. Nothing in the app needs changing for that — it is a
matter of what the GM calls it at the table.

---

## Overlay and terrain art

Overlay art — the blast, the cone, the shield, the beam — is **drawn in
canvas, not generated**. A template has to be whatever radius the weapon
says, and a bitmap stretched from a three-metre Blast to a sixty-metre one
goes soft exactly where the GM is reading an edge. Generated reference
images are useful to design against; see `drawBlast`, `drawShield`,
`drawCone` and `drawBeam` in `src/BattleMap.jsx` for what shipped from the
last set of references.

Cover and hazards are drawn for the same reason, and because they have to
recolour per theme.

## The fixtures sheet

The first prop sheet (sixteen everyday tokens, one per environment) was joined
by a second for what the map gained afterwards: the equipment a party works or
fears. It is cut, keyed and sized exactly as the first is (4x4, pitch-black
background, black becomes transparency), and it is the same sheet wherever it
is drawn, dressed in the place's materials.

```
node tools/fixtures-prompt.mjs                       # a voidship deck
node tools/fixtures-prompt.mjs "a flooded cargo hold, rusted plate"
node tools/fixtures-prompt.mjs --environment ice --condition frozen
```

Paste what it prints into the image model. The cells, left to right, top to
bottom, and what the map will use each for:

| # | Cell | Used for |
|---|------|----------|
| 1 | terminal_locked | cogitator terminal, locked (red screen) |
| 2 | terminal_open | cogitator terminal, accessed (green screen) |
| 3 | terminal_dead | cogitator terminal, burnt out |
| 4 | turret | sentry turret, barrel straight up |
| 5 | turret_off | sentry turret, switched off |
| 6 | shrine | shrine (sanctified ground) |
| 7 | vent | vent / crawlway mouth |
| 8 | tanks | promethium tanks |
| 9 | rift_a | warp rift |
| 10 | rift_b | warp rift, second picture (a spreading rift alternates the two) |
| 11 | airlock_closed | airlock, sealed |
| 12 | airlock_open | airlock, open (the opening is pure black, so the floor shows through) |
| 13 | breach | vacuum breach |
| 14 | radiation | radiation |
| 15 | zero_g | dead gravity |
| 16 | torpedo_breach | torpedo breach marker |

Three things to look at in what comes back, because they are what goes wrong:

- **Dark is not black.** Pure black is cut out. The vent shaft, the warp core,
  the breach and a cracked screen must be a very dark colour, not #000, or the
  deck shows through a hole that is not a hole. Only the open airlock is allowed
  a true black opening.
- **The screens.** The three terminals differ only by the colour of the screen
  (red, green, dead). If they come back as three grey boxes, generate again.
- **Which way is up.** Turret barrels point straight up the picture (the map
  turns them to their facing) and terminal screens face the bottom of the cell.
  A turret pointing sideways will be drawn sideways.

Nothing draws from this sheet yet. `FIXTURE_SLOTS` and `fixtureRole()` in
`src/spritesheet.js` are the table that will, and `mapprompt.check.mjs` holds
the prompt's cell order to it, so the picture and the code cannot disagree about
which cell is the turret. Keep the two lists in step if a cell is ever added.

---

## How a floor is drawn over

The tile is not laid the same way everywhere. Each room (squares joined
without crossing a wall, with a doorway as the edge) lays it one of the eight
ways a square can lie, from its own start point (`src/maplook.js`). That is
why a texture must tile **under rotation and mirroring too**: a seamless
square tile does, as long as nothing in it has a direction (a cast shadow, a
light from one side, lettering). The joins between rooms fall on walls and
doorways.

Over the floor go, in order: where two grounds meet with no wall between
them, each fades a little way into the other; two faint stain fields at
unrelated scales (grime, strength from the ground's `wash`); and a shadow
along every wall, deep on the north and west sides of a room and shallow on
the south and east, because the map is lit from the top left. Walls take a
material per ground (`WALL_LOOKS` in `src/maplook.js`); a generated or
uploaded ground gets one read off its own floor colour.


### No lamp in the picture

A floor tile is turned and mirrored room by room, so any light painted into it
(a bright quarter, a lit panel beside a shadowed one) lands as a bright half
and a dark half of a room, which reads as a mistake. Light the tile evenly.
The Flagship Deck's tile had one quarter twice as bright as the rest; it was
evened out with a wide median of its brightness (about 60 px, so rivets and
gutters are untouched) and each pixel scaled toward the 70th percentile of
that. Don't run the same on a tile whose light is part of the design (the Tau
station's skylight, the jungle's path): it washes them out.
