/* AI PAINT-OVER (paid). The deck as this app draws it, sent as the guide and
   painted back as a photograph with every wall, door and prop where it was,
   then laid under the deck as its picture floor, so the grid, the fog and
   the rules carry on over it.

   Shown only where credits are on sale (genai.js creditsInfo). One credit a
   picture; a failed one is given back. Packs are bought on Lemon Squeezy's
   own checkout in a new tab, and the balance is asked for again when the GM
   comes back to this tab. */

import React, { useEffect, useState } from 'react';
import { creditsInfo, buyCredits, paintOver } from './genai.js';
import { ENVIRONMENTS, MAX_DESCRIBE, PAINTOVER_COST } from '../lib/mapprompt.js';

export default function PaintOver({ hasDeck, makeGuide, onPicture, hintClass = 'rt-bm-hint' }) {
  const [info, setInfo] = useState(null);
  const [describe, setDescribe] = useState('');
  const [environment, setEnvironment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const refresh = () => creditsInfo().then(setInfo);
  useEffect(() => {
    refresh();
    // Back from the checkout tab: the webhook has usually landed by then.
    const back = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  if (!info || !info.enabled) return null;

  const run = async () => {
    setErr(''); setNote(''); setBusy(true);
    try {
      const { data, aspect } = makeGuide();
      const out = await paintOver({ guide: data, aspect, describe, environment });
      await onPicture(out.file);
      if (out.balance !== null) setInfo((i) => ({ ...i, balance: out.balance }));
      setNote('Painted over and laid under the deck. Undo takes it away; the credit stays spent.');
    } catch (e) {
      setErr(e.message || 'The paint-over failed.');
      refresh();
    } finally { setBusy(false); }
  };

  const buy = async (variant) => {
    setErr('');
    try { await buyCredits(variant); setNote('The checkout is open in a new tab. Credits appear here a few seconds after paying.'); }
    catch (e) { setErr(e.message || 'The checkout would not open.'); }
  };

  return (
    <div className="rt-paintover" style={{ marginTop: 16 }}>
      <h4>AI paint-over</h4>
      <p className={hintClass}>
        The deck as drawn here, repainted as a photograph with every wall, door and prop where it is, and laid
        under the deck as its picture. The grid, the fog and the rules carry on over it.
        {' '}{PAINTOVER_COST} credit a picture; a failed one is given back.
      </p>
      {!info.signedIn ? <p className={hintClass}>Sign in to paint maps over.</p> : (<>
        <div className="rt-bm-bar">
          <strong>{info.balance} credit{info.balance === 1 ? '' : 's'}</strong>
          <label className="rt-bm-num"><span>Looks like</span>
            <select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
              <option value="">What it is drawn as</option>
              {ENVIRONMENTS.map((env) => <option key={env.id} value={env.id}>{env.name}</option>)}
            </select>
          </label>
          <input className="rt-field" value={describe} maxLength={MAX_DESCRIBE} placeholder="Or say what it is (optional)"
            onChange={(e) => setDescribe(e.target.value)} aria-label="What the place is" />
          <button type="button" className="rt-btn" disabled={busy || !hasDeck || info.balance < PAINTOVER_COST} onClick={run}>
            {busy ? 'Painting… about thirty seconds' : `Paint this deck over (${PAINTOVER_COST} credit)`}
          </button>
        </div>
        {info.packs.length > 0 && (
          <div className="rt-bm-bar">
            {info.packs.map((p) => (
              <button key={p.variant} type="button" className="rt-btn ghost" onClick={() => buy(p.variant)}>
                Buy {p.label}{p.price ? ` · ${p.price}` : ''}
              </button>
            ))}
            <button type="button" className="rt-btn ghost" onClick={refresh}>Check my credits</button>
          </div>
        )}
        {!hasDeck && <p className={hintClass}>Draw a deck first: the paint-over follows what is drawn.</p>}
      </>)}
      {note && <p className={hintClass} role="status">{note}</p>}
      {err && <p className={hintClass} role="alert">{err}</p>}
    </div>
  );
}
