# Before the spring semester

What is left, as of 2026-12-30. Older items stay in `iteration_4_documents/ITERATION_4_TODO.md`; each room or door the import
could not place is printed by `npm run import:osm`.

## 1. To release

- [ ] Phone test, iPhone Safari and Android Chrome: pinch, drag, long-press pin, pull-up sheets, time picker, Home Screen app.
      The web touch code is new and has only run in an emulated phone.
- [ ] Look over the redesign on a phone, light and dark.
- [ ] Redeploy the report Worker if it hasn't been since `feature/ui-polish` (reports on Greek houses fail without it).
- [ ] Push, merge into `main` (this deploys), then open the live site, a class route link, and reload it.
- [ ] `npm run check:map`: the Library and Fine Arts closures are due a look on 2027-01-19. Confirm the University Center
      closure covers the west half, and Lot 38.

## 2. Automatic traces nobody has reviewed (14, all in the app)

Save each reviewed copy to `indoor-reviews/`, then `npm run merge:reviews`, `npm run import:osm`, `npm test`.

- [ ] UC: B180-B184 cut off; 9 stairs or elevators on one floor only; Stairs x9 and a men's restroom in B join no hallway
- [ ] LS: the 100-114 wing cut off on floor 1; Stairs south skips floor 2; 8 entrances join no walkway
- [ ] SEIR: no floor 2 (no diagram)
- [ ] SH: no restrooms; 8 entrances join no walkway
- [ ] SWSH: no restrooms; floor 1 in two halves
- [ ] KC: 9 entrances join no walkway
- [ ] Vandergriff Hall: rooms 120 and E120 and 9 floor 1 entrances join no hallway; floors 2 and 4 in two pieces (likely real)
- [ ] West Hall: floors 1 and 2 in two pieces
- [ ] UAB: door B34, a basement entrance and the east stair's landing join no hallway
- [ ] Texas Hall: basement only (no diagrams above); 2 entrances and Stairs x4 join no hallway
- [ ] Wetsel: doors 116, 117 and 214B join no hallway
- [ ] Swift Center: the 140s only connect from outside
- [ ] College Park Center: 6 entrances join no walkway
- [ ] Trinity Hall: nothing known

SH, SWSH, Vandergriff and College Park Center have no file in `indoor-reviews/` yet.

## 3. Reviewed buildings with something left

- [ ] CELB: room 153 has no door; floor 2 isn't mapped
- [ ] Heights on Pecan: check the floor 0 hallway from the entrance to Elevator 1 and Stairs x3 (added so its rooms can be
      reached); the rest of floor 0 isn't mapped
- [ ] NH: Stairs 3 and 5 on floor 1, Stairs 8 in the basement
- [ ] SAC: rooms 140 and 165 have no door
- [ ] FA: rooms 153AA and 153AB have no door; floor 1 in 5 pieces
- [ ] MAC: Stairs x12 and x6 and 2 entrances join no hallway
- [ ] CAPPA: floors 1-4 in pieces; door 220 and Stairs 1 on floor 2
- [ ] Floors in pieces: ARB 1, CPB 1, CRB 1, NANO 1, PE 2, PKH 1, Arlington Hall 1, Health Center B and 1

## 4. Needs a visit

- [ ] Floors with no usable diagram: SEIR 2, ERB 6, HH 3, Lofts 1, CELB 2, Heights 0, Texas Hall above the basement, CH above
      floor 1, Health Center 2, the rest of GACB, the ARB annex
- [ ] Restrooms, none marked in 13 buildings: Thermal Plant, The Lofts, CAH, EHS, NANO, Arlington Hall, Health Center, Heights on
      Pecan, CRB, ARDRC, CAPPA, SH, SWSH
- [ ] GPS: blue dot, following a route, and the "You're in <building>" prompt
- [ ] Ask EHS or Facilities for permission to use the evacuation diagrams, and for current floor plans

## 5. Later

- [ ] Thermal Plant lower level (diagrams 002A-D)
- [ ] Rough auto traces not in the app: CAPPA North, The Commons (floor 2), Finance and Administration Annex, Gilstrap, Maverick
      Stadium, the ballpark, Softball Clubhouse, Tennis Center, Tri Pre College Programs, West Mitchell Center
- [ ] Lots AO and UV: split the commuter strip from the resident lot
