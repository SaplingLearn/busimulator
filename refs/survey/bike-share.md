# Bike-share stations and bikes (looked at 27 December 2026)

The owner's rule: the same colours and shapes as the real scheme; no name, no logo, no sponsor's mark, no lettering of the operator.
Pictures are for looking only; nothing from them ships. Sizes stay those of `docs/streets/furniture.md` 1.3; what is not there is an ESTIMATE by eye.
Built in `src/furniture/bike_docks.js`, `tools/streets/parts/bike_docks.mjs`, `src/bicycle-models.js` (kind `share`); colours: `BIKE_SHARE` in `src/furniture/shared.js`.

| Thing | Seen | Built |
|---|---|---|
| Bike [1] [2] [3] | bright blue frame: one thick beam straight from the head to the crank, blue fork, seat tube and stays; black bars, saddle, post, chain case; bright crank disc; pale rims | the same |
| Back guard [1] [2] | dark grey rim, side plates as deep as the hub: white field with the sponsor, blue and teal sweeps before it, orange tail; long red lamp at its end | the same, the white field empty |
| Front [1] | grey tray, open to the bars, white side plates with coloured corners (sponsor); black box with the bell before the bars; front guard only behind the wheel | the same, plates empty |
| Electric bike [3] [8] [9] | pale grey to white all over: a straight, much thicker beam (battery inside) from a tall moulded head, broad arms beside the back wheel over the chain, pale guards, a round pale grey basket without plates, silver post, screen to the rider, an upright oval ring of light to the front; the same plates at the back wheel | kind `shareElectric`: the same, the ring lit white at night |
| Older dock [1] [3] [4] | grey tapering body in two cheeks, the front wheel stands between them and looks out behind; step at the foot; black lock block at the top front; coloured label on top | the same; the label is a plain white and blue patch |
| Newer dock, "Pillar" [2] [5] | round-backed grey pillar, a little taller, silver lock head with a small dark window (green when locked), dark solar strip down each side, white number disc, works without a pay post | the same, the disc empty |
| Plates | medium grey steel, sloped edges, no slots for the wheels | the same |
| Pay post [1] [4] [6] | pale shell, black front: name and place, blue card with prices, bright screen, card reader, round button; side plates with orange and blue sweeps, higher and longer at the back; black mast with the solar panel | the same; head blank, card with lines only |
| Panel [1] [4] | free standing beside the pay post at the row's end, black frame to the ground; map side: white head, blue column of text, map; other side a poster | "CYCLE MAP" and a map of flat shapes; an invented poster, "HOP ON", with a plain bicycle |

Which dock where:

- Kenmore Square: the OLDER docks, with pay post and panel, 8 November 2025 [1].
- Lansdowne station (52 docks): the NEWER ones, 17 May 2026 [2]. The photo shows one row there; the game's two rows are its own (the free ground).
- All other stations of the map: NOT RESOLVED; they have the older ones. The operator says new and replaced stations get the newer dock from September 2024 on [5]
  and the city added stations in Allston and the Fenway in summer 2025 [7], but no source names one of these. A new one goes into `PILLARS` in `bike_docks.js`.

Open:

- Electric bikes: 1,273 of about 6,100 in December 2026 (one in five) and nearly one ride in three [10] (the same article also says "one eighth of the fleet",
  which does not fit its own numbers). Built: 21 % of the bikes at docks, 5 of 16 of the scheme's riders. They help up to 18 miles an hour (29 km/h) [11].
- Motor: the maker names 500 W and not where it sits [9]; the front hub looks large in its pictures and is built so (ESTIMATE). Colour of the ring in this city: NOT RESOLVED (white).
- The Kenmore row really stands along the south kerb about 30 m east of the operator's point (photo position -71.09648, 42.34865 [1]; `docs/streets/kenmore.md`:
  (890.7, 147.1), some 12 m long), in one row with the pay post and panel at one end. In the game it stands at the operator's point, (864, 150), in two pieces. NOT moved.
- Whether a newer station near the campus has a pay post at all: NOT RESOLVED.

Sources (Wikimedia Commons unless said otherwise):

1. Bluebikes (54924730595).jpg, 2025-11-08, Kenmore Square
2. Bluebikes station at Lansdowne May 2026.jpg, 2026-05-17
3. Bluebikes station at Davis Square.jpg, 2024-08-21
4. Ruggles Bluebikes station 01, 03.jpg, 2019-09-14 (older colours of the plates: darker blue)
5. https://bluebikes.com/blog/new-pillar-station
6. Bluebikes Kiosk.jpg, 2020-10-03, Park Drive at Buswell Street
7. https://mass.streetsblog.org/2025/07/24/boston-installing-more-bluebikes-stations-in-fenway-allston-and-brighton
8. Bluebikes station and ramp to Four Corners Geneva station, October 2026.jpg
9. https://www.lyft.com/blog/posts/meet-lyfts-new-ebike (text and pictures)
10. https://www.bostonglobe.com/2026/12/01/metro/bluebikes-e-bikes-boston-growing-demand/
11. City of Cambridge, "Bluebikes Ebikes" (read in a search result only): https://www.cambridgema.gov/CDD/Transportation/gettingaroundcambridge/bikesincambridge/bikeshare/bluebikesebikes
