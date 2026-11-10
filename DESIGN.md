# Design

Source of truth: *Proloco Trade · Celostna podoba v2* (October 2026). These are the parts this app uses.

## Colour (tokens in `src/app/globals.css`)

| Token | Hex | Use |
|---|---|---|
| petrol | `#003E51` | Logo, headlines, primary buttons, the date band |
| turkiz | `#0097AF` | The ^ v mark, selection, focus, current-tab underline. Never small text on paper (contrast 3.3:1) |
| oglje / oglje 2 | `#1E1F22` / `#2B2C30` | Text, the admin sidebar, booked days |
| papir | `#F3F1EC` | Page ground |
| kamen | `#D9D6CF` | Lines and borders |
| siva / siva T | `#8B8A85` / `#A8A7A1` | Muted, non-text. Secondary text uses `#5D5C57` for AA contrast |

Never pure black or white. State colours are muted: late `#A8443A`, service `#8A6D12`, available `#2D6F66`.

## Type

- **Barlow Condensed Bold**, capitals: page titles and item names. Headlines are never scaled below their step.
- **IBM Plex Mono**, capitals, tracked +0.08em: data only, such as codes, sizes, dates and states.
- **Inter**: everything else.

## Voice

Numbers instead of adjectives. No dashes in copy: use a full stop, comma, colon or brackets. Date ranges read "12. 11. do 15. november 2026". Address dealers with "vi". Keep product names in their original form.

## Signature

The availability strip: one cell per day for the next 14 days on every catalogue card. It reads like a timetable row: dark for booked, hatched for partly booked gear, a turquoise underline for the chosen period. The admin timeline is the same strip scaled to the whole fleet.

## Product photos

Photos sit on the `--sunken` stone well with `mix-blend-mode: multiply`, so white studio backgrounds disappear. Text never goes over the product.
