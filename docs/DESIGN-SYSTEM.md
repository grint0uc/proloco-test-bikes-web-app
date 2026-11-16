# Proloco Trade × SCOTT: dealer app design system

The approved design of the test-bike booking app (proloco-test-bikes.vercel.app), November 2026. It covers the look, the components and how booking behaves. The source of truth in code is `src/app/(dealer)/dealer.css`, `src/components/catalog.tsx` and `src/app/(dealer)/potrditev/page.tsx`.

## 1. Principles

- B2B tool, not a shop: show only what a dealer needs to book. Codes, serial numbers and pedals sit behind the info icon.
- Brand-book palette only. No tints, no shadows, no gradients.
- Two typefaces only.
- One corner radius: 4 px.
- No middle dots (·) between text. Use commas, line breaks or separate elements.
- Dates are never set globally. Every booked bike carries its own dates.

## 2. Colour

| Token | Hex | Use |
|---|---|---|
| Petrol | `#003E51` | Headings, primary buttons, filter bar, links, selected range ends |
| Turkiz | `#0097AF` | Selected size, selected days, active nav underline, avatar, check marks |
| Oglje | `#1E1F22` | Body text, button hover |
| Oglje 2 | `#2B2C30` | Secondary text |
| Papir | `#F3F1EC` | Page background, active filter chip |
| Highlights | `#F6F7F7` | Cards, panels, inputs, size buttons |
| Kamen | `#D9D6CF` | Borders, dividers, free-day outline, disabled button |
| Siva | `#8B8A85` | Past days, fully unavailable model name |
| Siva T | `#A8A7A1` | Divider between the two marks |
| Busy red | `#B5463B` | Busy days and unavailable sizes only (outside the brand book, agreed exception) |

Not used: S.E.D. yellow and Mezgec, plus the tints left in the admin CSS.

## 3. Type

| Role | Font | Size |
|---|---|---|
| Page title (h1) | Barlow Condensed 700, uppercase | 56 px desktop, 40 px phone |
| Nav links | Barlow Condensed 700, uppercase | 24 px desktop, 22 px phone dropdown |
| Card model name | Barlow Condensed 700, uppercase | 24 px desktop, 26 px phone |
| Panel / sidebar title | Barlow Condensed 700, uppercase | 28 px |
| Body, buttons, labels | Inter 400 to 600 | 14 to 17 px |

Dates are written in Inter: `19. 11. do 23. 11.` in cards and lists, `čet, 19. nov do pon, 23. nov` on the checkout.

## 4. Layout

- Desktop: content max 1344 px, side padding 48 px. Card list (flex 999 1 640 px) plus a 320 to 360 px sticky sidebar "Vaša rezervacija".
- Under 1000 px: one column, sidebar replaced by a fixed bottom bar (count, total with info icon, Nadaljuj).
- Under 600 px: the calendar panel goes full screen.
- Touch targets at least 44 px on the phone (sizes 56 × 48, dates 44 tall).

## 5. Components

**Header.** Papir, 68 px (64 on phone), 1 px Kamen bottom border.
- Top left: petrol block flush to the corner, only the bottom-right corner rounded. It holds the Proloco symbol (Turkiz), a 1 px Siva T divider and the SCOTT symbol (Papir), each 32 px tall (28 on the phone).
- Centre: nav links "Testna kolesa", "Oprema za dogodke", "Moje rezervacije". The active link gets a 3 px Turkiz underline, and "Moje rezervacije" shows a Turkiz count badge.
- Top right: round Turkiz avatar with initials and the store name, no background box. The phone shows the avatar only.
- On the phone the nav becomes one button with the current section and a chevron that opens a dropdown.

**Admin sidebar.** Charcoal. The same two symbols with the divider, no background block.

**Filter bar.** Petrol bar with category chips. Active chip: Papir background, Petrol text. Others: plain Highlights text, no border.

**Model card.** Highlights, 1 px Kamen border.
- Desktop row: image 112 × 64, name and category, size buttons, info icon.
- Phone: image and name on top, sizes and info icon in one row, wrapping when needed.
- The bike photo is cropped to the bike and blends into the card (multiply).
- A model with no available units is greyed out: Papir background, greyscale image, grey name.

**Size button.**
- Default: Highlights with a 2 px Kamen border.
- Selected (the unit has at least one line): Turkiz fill.
- Unavailable: transparent, red border and text, 50 % opacity, struck through.
- Several units of one size are labelled M1, M2 and so on.
- Event gear uses one "Izberi" button instead of sizes.

**Line under a card.** One per booked unit and range: Turkiz check, unit label, an editable date field (calendar icon plus dates, 2 px Kamen border) and a remove ×. A line that is no longer available turns red.

**Sidebar "Vaša rezervacija".**
- Lines grouped by model, each with unit, date field and remove ×.
- Total "Izposoja", with an info icon that reveals "3 dnevi brezplačno, nato 20,00 € na kolo na dan."
- Primary button "Nadaljuj".

**Calendar panel.** A right-hand drawer (440 px) on desktop, full screen on the phone. No dark backdrop.
- Title "Izberite termin", "Spremenite termin" or "Razpoložljivost", with a close button.
- Model dropdown, then size chips (or a quantity stepper for gear).
- Month with previous/next arrows and the weekday row P T S Č P S N.
- Day states:
  - Free: Kamen outline.
  - Selected: Turkiz fill.
  - Range start and end: Petrol fill.
  - Busy: red, see-through, struck through.
  - Already in your reservation: Turkiz outline.
  - Past: grey, no outline.
- Legend under the month.
- Details list: code, serial, size, category, pedals.
- Footer: a status line (dates, number of days, price, or what is wrong) and the primary button "Dodaj v rezervacijo" or "Shrani termin".

**Checkout "Potrdite rezervacijo".**
- Summary box grouped by model, each line showing the unit and the weekday dates.
- Store details as text with an "Uredi" link, which opens the fields.
- Pick-up options as radio cards: Kranj, own transport, Pošta Slovenije.
- Note field and terms checkbox.
- Sticky footer with the total and "Rezerviraj".

**Buttons.** Primary: Petrol, Papir text, 52 px tall, 4 px radius; hover Oglje; disabled Kamen. Icon buttons are transparent with Petrol icons.

## 6. Behaviour

1. A reservation is a set of lines, each with its own unit, quantity, first day and last day.
2. Tapping a size opens the calendar for that unit, pre-filled with the last range the dealer confirmed (remembered in the browser). The first tap sets the first day, the second the last day. Tapping the same day twice books one day. Tapping before the start begins again.
3. Busy, past and already-booked days can't be picked. A range that crosses one shows a red message and disables the button. Maximum 60 days.
4. The same bike can be on several lines if the ranges do not overlap. Gear lines count against the stock.
5. Tapping a date on a line reopens the calendar to edit that line. The info icon opens the panel only to check availability (and can still add).
6. The basket lives in the browser, shared between bikes and gear, until the booking is confirmed. After that the lines are cleared and the last range is kept.
7. The server checks every line again inside one locked transaction, counting earlier lines of the same booking. Concurrent bookings of the same bike: exactly one succeeds.
8. Pricing per bike line: the first 3 days are free, then 20 € per day. Gear is free. Late return: the rate set in admin, per piece and day. Cleaning: up to 30 € per bike.
9. E-mails list every line with its own dates. The day-before reminder lists only the lines that start the next day.

## 7. Copy

- Slovenian, short and literal: "Izberite termin", "Dodaj v rezervacijo", "Nadaljuj", "Rezerviraj".
- No middle dots and no dashes in date ranges; use "do".
- Prices in the Slovenian format: `40,00 €`.
