# 13. Product page

Base id: `video-styles/product-page`

## Choose it when

A short commercial, product launch, or offer video for a real physical or digital product: a clean opening showcase, a feature breakdown with callout lines, and a clear price-and-order end card. Works as a standalone product ad (voiceover or music) or cut into a talking-head review. Not for stories or tutorials without a product.

## Look

The opening fills the frame with the brand colour, sun rays, and the product large on a podium with a round price sticker. The details sit on clean white, the offer card on dark. `Alexandria` bold with an `Amiri` second line. Match the product's own colour once in `<project>/look.json` (`colors.accent`, `colors.accent2`).

## Captions

None over `product-hero`, `product-points`, or `product-offer`: the headline, callouts, and price already occupy the frame. If the video also has talking-head clips, build `word-highlight` captions only from a copy of `words.json` covering the camera clips:

```
RUN captions build <project>/words-camera.json --style word-highlight --project <project>
```

## Pace

- Standard 3-beat ad structure: `product-hero` (3.5–4.5 s) -> `product-points` (4.5–6 s) -> `product-offer` (3.5–4.5 s).
- If talking-head footage is included, open on the person or the hero product, cut to `product-points` as features are named, and close on `product-offer`.
- Land each feature callout in `product-points` on its spoken word using `@words` from `words.json`.

## Scenes and tools

| Need | Command |
| --- | --- |
| Large product, two-tier headline, price | `RUN scene add product-hero --project <dir> --at 0 --duration 4.2 --set picture=product.png --set "kicker=الإصدار الجديد" --set "headline=تصميم بسيط" --set "highlight=يليق بكل يوم" --set "price=650 جنيه" --set "note=عبوة 100 مل"` |
| Product with 2 to 4 callout lines | `RUN scene add product-points --project <dir> --at 4.2 --duration 5 --set picture=product.png --set "title=تفاصيل بتفرق" --set "points=غطاء مغناطيس = قفل محكم @غطاء \| زجاج سميك = حماية عالية @زجاج"` |
| End card: struck old price, new price, order | `RUN scene add product-offer --project <dir> --at 9.2 --duration 4.2 --set picture=product.png --set "title=عبوة 100 مل" --set "old=850 جنيه" --set "price=650 جنيه" --set "cta=اطلب من اللينك في البايو"` |

Type a plain `|` between items (escaped above only for the table).

- **picture:** pass the user's product photo (transparent PNG/WebP looks best; run `RUN hyperframes remove-background` if needed) or a cut-out name from `RUN vox pieces`. Leaving `picture` empty draws a built-in studio bottle for previews only.
- **product-offer:** leave `--set old=` empty when there is no discount; `--set tone=light` switches the end card from dark studio to light studio.

## Sound

`RUN sound place <project>/shot-cues.json --project <project>`: clean whooshes on entrances, subtle clicks on feature callouts and CTA. Optional light modern music bed far under the voice ([sound-effects](../../sound-effects/SKILL.md)).

## Never

- Invented prices, fake discounts, made-up reviews, star ratings, stock counts, or claims the user did not supply. Ask for every number, feature, and ordering instruction first.
- Real brand logos or trademarked packaging the user does not own.
- Captions overlapping `product-hero`, `product-points`, or `product-offer`.
- More than 4 points on `product-points`.

## Order of work

1. Ask the user for their product picture, real features (2 to 4), real price (and old price only if there is a real discount), and how to order. Never guess any of these.
2. If the product photo has a messy background, cut it out with `RUN hyperframes remove-background` first.
3. If there is voiceover, run `RUN captions listen` and fix `words.json` with them.
4. Show the 3-scene plan in Arabic (exact text, prices, callouts) and get a yes.
5. Add `product-hero`, `product-points`, and `product-offer` with `RUN scene add ...`, place sounds, run `RUN hyperframes check --json`, inspect snapshots, then review.

Grammar adapted from ghost-editor (MIT), see [credits](../credits.md).
