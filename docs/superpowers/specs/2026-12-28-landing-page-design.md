# Otla landing page: design

Status: design approved by the owner on 2026-12-28, from a working mockup with real stays. Section 3's note on search results was added afterwards.

## 1. Goal

Get more visitors from the landing page to a stay page **with dates already chosen**, which is one step from reserving.

**[Owner]** Conversion-focused, built around the property card, with sections, animation and small interactions.

**What holds it back today** (checked on the running site at 1440 and 375 px)

| Problem | Effect |
|---|---|
| The card's price is the same grey as everything else and leaves out fees. The small print at the bottom of the page says so | The total goes up later, on the stay page |
| The card shows a price for "2 nights" but not which nights | The guest opens a stay without knowing if it's free |
| No visible headline or reason to choose Otla | A first-time visitor sees only rows of photos |
| Eleven rows with the same rhythm | Nothing breaks the scroll or answers doubts |
| On phones, "Loved by guests" touches the heart | Looks broken, easy to mis-tap |
| Saving a stay gives almost no feedback | Guests don't learn that a Saved page exists |

## 2. The card

```
┌──────────────────────┐
│ Loved by guests    ♡ │
│        photo         │
│        • • • •       │
└──────────────────────┘
Saltline House   ★ 4.7 (3)
Whole house in Agonda
Sleeps 6 · 3 bedrooms
₹19,044 for 2 nights          ← dark and bold; fees included
8 to 10 Jan                   ← real free dates, carried to the stay page
```

- **Offer:** with a date search, the searched nights. Otherwise the next free Friday-to-Sunday, looking at the next 8 weekends and starting after today. If all 8 are taken, the two-night price with no dates.
- **[Owner]** The price always includes cleaning and service fees, everywhere cards appear. The first number is higher than before (Deodar Cottage: ₹11,832, was ₹10,400), and is the same one the booking panel shows. Sorting by price uses this same number.
- Clicking the card opens the stay page with those dates (and searched guests) filled in.
- Larger cards: 5 across on wide screens, 4 up to 1240 px, 3 up to 1000 px, 1.6 on phones (now 6, 5, 4, 2.15).
- No "Loved by guests" badge inside the "Homes guests love" row, where every card would have it.

## 3. The page, top to bottom

1. **Header and search.** Unchanged.
2. **Intro.** Headline "Homes across India, priced in full" and three facts: "Only free dates shown", "Cleaning and service fees included", "Cancel up to the day before you arrive". Short enough that the first row's prices are visible without scrolling at 1440×900 and 375×812.
3. **Homes guests love.**
4. **Homes free 8 to 10 January.** Every stay free on the nearest offered weekend, up to 12. Left out when there are fewer than 4.
5. **The second row from the database**, today "Hear the sea from bed".
6. **The price on the card is the whole price.** A real card beside four widening steps that build to its total: nights, cleaning, service, total. The steps echo the Otla logo. This is the one memorable moment on the page.
7. **The other rows**, in today's order.

**Search results** keep the filter page's layout and wide rows. Each row shows the same full price, dates and link as the card, with the nightly rate in small text because the price filter works on nightly rates. Otherwise a guest would go from "priced in full" to prices without fees.

The filter page's "Filter all … stays" button stays, at the right of the intro.

## 4. Look

Keep Otla's own system: indigo, marigold and leaf, Bricolage Grotesque for display, Instrument Sans for text. The ui-ux-pro-max search suggested sky blue with orange, aurora gradients and Noto Sans Thai; none of it fits an existing Indian brand, so it isn't used. Its rules on contrast, touch size, reduced motion and "one or two moving things per view" are.

## 5. Motion

| Where | What happens | Time |
|---|---|---|
| Card, pointer over | Photo grows to 1.03 | 300 ms |
| Card, pressed | Photo shrinks to 0.985 | 100 ms |
| Card photo, turned | Crossfade; the next photo starts loading when the pointer arrives | 200 ms |
| Heart, saving | One pop: 1 → 1.3 → 1 | 280 ms |
| Message after saving | Slides up 12 px, stays 5 s, waits while hovered or focused | 200 ms in |
| Price steps | Each rises 16 px in turn as the section scrolls into view | tied to scroll |

- CSS only, with no animation library. Everything is readable without animation, in older browsers and before scripts load.
- With "reduce motion" on, nothing moves.
- Rows don't fade in on scroll: it delays the cards, which are what people came for.

## 6. Honesty rules

- No countdowns, "3 people are looking" or "only 1 left". A date is shown only because it's free.
- No testimonial section yet. Today's reviews are invented samples; the admin design says samples must never be sold as real. Add one after stage 5, with real reviews.
- Don't write "free cancellation" or "nothing is charged": payments arrive in stage 4 and will change both.

## 7. Not included

- **Measuring the result.** The site has no analytics, so we can't yet prove the change helps. It needs a choice of tool and a privacy text from the owner.
- A photo that flies from card to stay page. The same stay can be in several rows, which the browser feature for this doesn't allow without extra work.
- Editing the intro, weekend row and price section from the panel. The other rows are editable from stage 3, as already planned.

## 8. Order of work

After stage 1 (database) and the new filter page. Both are being built now and change the same files. This page then changes the look on purpose; the admin design's "the look stays as it is now" applies to stage 1.
