# Paid tier: credits for AI paint-over

Built on the side, on the `paid-tier` branch. It is not on the live site, and it
stays invisible even if merged: nothing is sold and no paint-over is offered
until `CREDITS_ENABLED=1` **and** every Lemon Squeezy setting below is present.

## What it does

- **AI paint-over** (Battle map → Build → Picture). The deck as the app draws it
  (floor, lit walls, doors, props, no grid) goes to the image model as a guide
  and comes back repainted as a photograph, with every wall, door and prop where
  it was. It is laid under the deck as its picture floor, so the grid, fog and
  rules carry on over it. One credit per picture; a failed one is refunded.
- **Credits** are sold as one-off packs that never expire, through Lemon
  Squeezy's hosted checkout. Lemon Squeezy is the merchant of record: it charges
  the card and collects and pays EU VAT, so x-code.studio files no VAT returns
  for these sales.

## Files

| File | What | Moves to another app? |
| --- | --- | --- |
| `lib/credits.js` | the ledger: balance, spend, refund, grant once per order, revoke on refund, history | as is |
| `lib/lemonsqueezy.js` | packs from env, checkout request, webhook signature, what an event means | as is |
| `api/credits.js` | `GET` balance and packs, `POST ?a=checkout`, `POST ?a=webhook` | as is, change the import of `NS`/`redis`/auth |
| `api/generate-texture.js` (`kind: "paintover"`) | spends a credit, calls the model, refunds on failure | copy `paintOver()` |
| `lib/mapprompt.js` `buildPaintoverPrompt` | the prompt (grimdark 40k) | rewrite the look for the new setting |
| `src/PaintOver.jsx`, `src/genai.js` (end) | the panel and its calls | as is, give it a `makeGuide` |

Checks: `lib/credits.check.mjs`, `lib/lemonsqueezy.check.mjs`, and the paint-over
block in `lib/mapprompt.check.mjs`.

## Setting it up

1. **Lemon Squeezy store** in the name of x-code.studio. Activate it (identity
   and payout details) before going live; test mode works before that.
2. **Product** "Map paint-over credits", one-off, with one **variant per pack**,
   for example 20 credits €5, 60 credits €12, 150 credits €25. Note each
   variant's numeric id.
3. **API key**: Settings → API. **Store id**: Settings → Stores.
4. **Webhook**: Settings → Webhooks → `https://<your domain>/api/credits?a=webhook`,
   events `order_created` and `order_refunded`, and a signing secret you choose.
5. **Environment** (Vercel → Project → Settings → Environment Variables):

   ```
   CREDITS_ENABLED=1
   LS_API_KEY=...
   LS_STORE_ID=12345
   LS_WEBHOOK_SECRET=...
   LS_PACKS=[{"variant":"111111","credits":20,"label":"20 paint-overs","price":"€5"},{"variant":"222222","credits":60,"label":"60 paint-overs","price":"€12"}]
   LS_REDIRECT_URL=https://<your domain>/          # optional: where buyers land after paying
   LS_ALLOW_TEST=1                                 # only while testing: lets test-mode orders grant credits
   ```

   Set these on a **Preview** environment first to try it without touching production.

## Testing

1. With the variables above on a preview deployment and the store in test mode,
   open Battle map → Build → Picture: the AI paint-over panel shows 0 credits.
2. Buy a pack with card `4242 4242 4242 4242`, any future date, any CVC.
3. Back on the tab, the balance updates within a few seconds (the webhook).
   If not, Lemon Squeezy → Webhooks shows each delivery and its response.
4. Paint a deck over. A refund in Lemon Squeezy takes the order's unspent
   credits back.

Remove `LS_ALLOW_TEST` before selling for real.

## How the money is safe

- Credits per pack come from `LS_PACKS` on the server, never from the browser or
  anything a buyer can put in the checkout.
- The webhook is checked against the raw body's HMAC-SHA256 with your secret;
  anything unsigned is refused.
- An order is granted once, however often Lemon Squeezy retries it (the order id
  is claimed first). A refund revokes once, never below zero.
- A spend that would go below zero is put back and refused.
