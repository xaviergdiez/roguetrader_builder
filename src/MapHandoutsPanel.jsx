import React, { useEffect, useRef, useState } from 'react';
import { HANDOUT_KINDS } from './handouts.js';
import { readMapHandouts, readMapHandout, newMapHandout, squareName, MAX_MAP_HANDOUTS } from './maphandouts.js';
import { thingsOn } from './battlemap.js';
import { putLocalFile } from './localfiles.js';
import { useLocalPicture, TableHandout } from './HandoutsPanel.jsx';
import { generateHandoutPicture } from './genai.js';
import { HANDOUT_ASPECTS } from '../lib/mapprompt.js';
import PictureCrop from './PictureCrop.jsx';

/* A MISSION'S HANDOUTS ON THE MAP (maphandouts.js): what the party finds by
   working a thing on a deck. Each is written here, with a picture uploaded
   and cut to shape or generated, a clip and a recording if it has them, and
   tied to a thing on a saved deck; in play a click on that thing puts it up
   over the map. `decks` are the saved decks ({ id, name, map? }); `loadDeck`
   fetches one whose map is not in hand. */
const fileId = () => 'mhf-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export default function MapHandoutsPanel({ journal, editMission, decks = [], loadDeck }) {
  const missions = (journal && journal.missions) || [];
  const [missionId, setMissionId] = useState(missions.length ? missions[0].id : '');
  const mission = missions.find((m) => m.id === missionId) || missions[0] || null;
  const list = readMapHandouts(mission && mission.mapHandouts);
  const [openId, setOpenId] = useState(null);
  const cur = list.find((h) => h.id === openId) || null;
  const picture = useLocalPicture(cur && cur.image);
  const [crop, setCrop] = useState(null);           // the file being cut to shape
  const [gen, setGen] = useState(null);             // { describe, aspect } while Generate is open
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState(false);
  const [things, setThings] = useState({});         // deck id -> its things, once its map is in hand
  const picRef = useRef(null), vidRef = useRef(null), sndRef = useRef(null);

  // The things on the open handout's deck, fetching the deck if need be.
  const deckId = cur && cur.deck;
  useEffect(() => {
    if (!deckId || things[deckId]) return;
    const d = decks.find((x) => x.id === deckId);
    if (d && d.map) { setThings((t) => ({ ...t, [deckId]: thingsOn(d.map) })); return; }
    if (!loadDeck) return;
    let gone = false;
    loadDeck(deckId).then((full) => { if (!gone && full && full.map) setThings((t) => ({ ...t, [deckId]: thingsOn(full.map) })); })
      .catch(() => {});
    return () => { gone = true; };
  }, [deckId, decks]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!mission) return null;
  const save = (next) => editMission(mission.id, (x) => ({ ...x, mapHandouts: next }));
  const update = (id, patch) => save(list.map((h) => (h.id === id ? readMapHandout({ ...h, ...patch, id: h.id }) : h)));
  const add = () => {
    if (list.length >= MAX_MAP_HANDOUTS) { setNote(`A mission holds ${MAX_MAP_HANDOUTS}. Take one out first.`); return; }
    const h = newMapHandout();
    save([...list, h]);
    setOpenId(h.id);
  };
  const remove = (h) => {
    if (!window.confirm(`Take “${h.title || 'this handout'}” off the mission?`)) return;
    save(list.filter((x) => x.id !== h.id));
    setOpenId(null);
  };
  // A file kept in this browser, and the handout pointed at it.
  const keep = async (blob, name, field) => {
    const id = fileId();
    try { await putLocalFile(id, blob, { name }); } catch {
      setNote('This browser would not keep the file. A private window keeps nothing.');
      return;
    }
    update(cur.id, { [field]: id, [field + 'Name']: name });
    setNote('');
  };
  const choose = (field, type) => (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith(type + '/')) { setNote(`That is not ${type === 'audio' ? 'a sound' : `a ${type}`} this can play.`); return; }
    if (field === 'image') setCrop(f); else keep(f, f.name, field);
  };
  const generate = async () => {
    setBusy(true); setNote('Generating the picture… about twenty seconds.');
    try {
      const blob = await generateHandoutPicture({ describe: gen.describe, kind: cur.kind, aspect: gen.aspect });
      await keep(blob, 'Generated picture.png', 'image');
      setGen(null);
      setNote('');
    } catch (e) {
      setNote(e.message || 'The picture could not be made.');
    } finally { setBusy(false); }
  };

  const deckName = (id) => (decks.find((d) => d.id === id) || {}).name || 'a deck no longer saved';
  const thingName = (h) => {
    const t = (things[h.deck] || []).find((x) => x.at === h.at);
    return h.at ? `${t ? t.name : 'nothing there now'} at ${squareName(h.at)}` : 'not tied to anything yet';
  };

  return (
    <div className="rt-mhos">
      <div className="rt-conds-h">Handouts on the map</div>
      <p className="rt-vox-hint">
        What the party finds by working a thing on a deck: the logs in a cogitator, a pict and a recording in a crate, the
        words on a shrine. Tie one to a thing on a saved deck, and in play a click on that thing puts it up over the map.
        A terminal gives it up when the party gets in. The players never see this list.
      </p>
      {missions.length > 1 && (
        <label className="rt-shipsel">
          <span className="rt-shipsel-k">Mission</span>
          <select className="rt-sel" value={mission.id} aria-label="Mission for the handouts on the map"
            onChange={(e) => { setMissionId(e.target.value); setOpenId(null); }}>
            {missions.map((m) => <option key={m.id} value={m.id}>{m.name || 'Untitled mission'}</option>)}
          </select>
        </label>
      )}
      <ul className="rt-list">
        {list.map((h) => (
          <li key={h.id} className="rt-entry">
            <button type="button" className={'rt-hos-item' + (h.id === openId ? ' on' : '')} aria-expanded={h.id === openId}
              onClick={() => { setOpenId(h.id === openId ? null : h.id); setCrop(null); setGen(null); setNote(''); }}>
              <span className="rt-hos-k">{h.deck ? `${deckName(h.deck)} · ${thingName(h)}` : 'not on a deck yet'}</span>
              <span>{h.title || 'Untitled'}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="rt-btnrow">
        <button type="button" className="rt-btn" onClick={add}>Add a handout on the map</button>
      </div>

      {cur && (
        <div className="rt-mho-edit">
          <div className="rt-btnrow">
            <label className="rt-shipsel"><span className="rt-shipsel-k">Looks like</span>
              <select className="rt-sel" value={cur.kind} aria-label="What the handout looks like" onChange={(e) => update(cur.id, { kind: e.target.value })}>
                {HANDOUT_KINDS.map((k) => <option key={k.id} value={k.id} title={k.note}>{k.name}</option>)}
              </select>
            </label>
            <input className="rt-field" value={cur.title} maxLength={80} placeholder="Title" aria-label="Title of the handout"
              onChange={(e) => update(cur.id, { title: e.target.value })} />
          </div>
          <textarea className="rt-field" rows={4} value={cur.text} maxLength={4000} aria-label="What the handout says"
            placeholder="What it says: the log entry, the manifest, the words on the plaque…"
            onChange={(e) => update(cur.id, { text: e.target.value })} />

          <div className="rt-mho-media">
            <div className="rt-mho-slot">
              <span className="rt-shipsel-k">Picture</span>
              {picture ? <img className="rt-mho-thumb" src={picture} alt="" /> : <span className="rt-vox-hint">none</span>}
              <input ref={picRef} type="file" accept="image/*" hidden aria-label="Picture to upload" onChange={choose('image', 'image')} />
              <div className="rt-btnrow">
                <button type="button" className="rt-btn ghost" onClick={() => picRef.current.click()}>Upload…</button>
                <button type="button" className="rt-btn ghost" onClick={() => setGen(gen ? null : { describe: '', aspect: '4:3' })}>Generate…</button>
                {cur.image && <button type="button" className="rt-btn ghost" onClick={() => update(cur.id, { image: null, imageName: '' })}>Take it off</button>}
              </div>
            </div>
            <div className="rt-mho-slot">
              <span className="rt-shipsel-k">Video</span>
              <span className="rt-vox-hint">{cur.video ? cur.videoName || 'a clip' : 'none'}</span>
              <input ref={vidRef} type="file" accept="video/*" hidden aria-label="Video to upload" onChange={choose('video', 'video')} />
              <div className="rt-btnrow">
                <button type="button" className="rt-btn ghost" onClick={() => vidRef.current.click()}>Choose a clip…</button>
                {cur.video && <button type="button" className="rt-btn ghost" onClick={() => update(cur.id, { video: null, videoName: '' })}>Take it off</button>}
              </div>
            </div>
            <div className="rt-mho-slot">
              <span className="rt-shipsel-k">Sound</span>
              <span className="rt-vox-hint">{cur.audio ? cur.audioName || 'a recording' : 'none'}</span>
              <input ref={sndRef} type="file" accept="audio/*" hidden aria-label="Sound to upload" onChange={choose('audio', 'audio')} />
              <div className="rt-btnrow">
                <button type="button" className="rt-btn ghost" onClick={() => sndRef.current.click()}>Choose a recording…</button>
                {cur.audio && <button type="button" className="rt-btn ghost" onClick={() => update(cur.id, { audio: null, audioName: '' })}>Take it off</button>}
              </div>
            </div>
          </div>

          {crop && <PictureCrop file={crop} onCancel={() => setCrop(null)}
            onDone={(blob) => { setCrop(null); keep(blob, crop.name, 'image'); }} />}
          {gen && (
            <div className="rt-mho-gen">
              <textarea className="rt-field" rows={2} value={gen.describe} maxLength={600} aria-label="What the picture shows"
                placeholder="What it shows: a servo-skull wired to a vox-caster, the captain's face before the fall…"
                onChange={(e) => setGen({ ...gen, describe: e.target.value })} />
              <div className="rt-btnrow">
                <label className="rt-shipsel"><span className="rt-shipsel-k">Shape</span>
                  <select className="rt-sel" value={gen.aspect} aria-label="Shape of the generated picture" onChange={(e) => setGen({ ...gen, aspect: e.target.value })}>
                    {HANDOUT_ASPECTS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
                <button type="button" className="rt-btn" disabled={busy || !gen.describe.trim()} onClick={generate}>
                  {busy ? 'Generating…' : 'Generate the picture'}
                </button>
                <span className="rt-vox-hint">Shown as the handout{'’'}s kind shows things. One of the day{'’'}s images.</span>
              </div>
            </div>
          )}

          <div className="rt-btnrow">
            <label className="rt-shipsel"><span className="rt-shipsel-k">On the deck</span>
              <select className="rt-sel" value={cur.deck} aria-label="Deck the handout is on"
                onChange={(e) => update(cur.id, { deck: e.target.value, at: '' })}>
                <option value="">Choose a deck…</option>
                {decks.map((d) => <option key={d.id} value={d.id}>{d.name || 'Untitled deck'}</option>)}
                {cur.deck && !decks.some((d) => d.id === cur.deck) ? <option value={cur.deck}>(missing)</option> : null}
              </select>
            </label>
            {cur.deck && (
              <label className="rt-shipsel"><span className="rt-shipsel-k">Tied to</span>
                <select className="rt-sel" value={cur.at} aria-label="Thing the handout is tied to"
                  onChange={(e) => update(cur.id, { at: e.target.value })}>
                  <option value="">{things[cur.deck] ? (things[cur.deck].length ? 'Choose a thing…' : 'This deck has no terminals, crates or markers') : 'Reading the deck…'}</option>
                  {(things[cur.deck] || []).map((t) => <option key={t.at} value={t.at}>{t.name} at {squareName(t.at)}</option>)}
                  {cur.at && things[cur.deck] && !things[cur.deck].some((t) => t.at === cur.at)
                    ? <option value={cur.at}>nothing there now, at {squareName(cur.at)}</option> : null}
                </select>
              </label>
            )}
          </div>
          <div className="rt-btnrow">
            <button type="button" className="rt-btn" onClick={() => setPreview(true)}>Preview</button>
            <button type="button" className="rt-btn ghost" onClick={() => remove(cur)}>Take it off the mission</button>
          </div>
        </div>
      )}
      {note ? <p className="rt-vox-hint" role="status">{note}</p> : null}
      {preview && cur && <TableHandout handout={cur} onClose={() => setPreview(false)} />}
    </div>
  );
}
