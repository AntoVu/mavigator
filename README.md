# Mavigator

### Vision Statement:
The UTA Campus Map nicknamed "Mavigator" will improve productivity of UTA students. It will reduce navigation time across the university by automating pathfinding starting from ideal parking spaces, fastest paths to classes, and reduce confusion of room number labeling. It will be a precise system that PDF maps and other online maps do not have the resources to recreate.

---

CSE-3311 Fall 2026, Team 7. Written in TypeScript with React Native and Expo, and **shipped as a mobile website**.

**Live site: https://antovu.github.io/mavigator/**

## A website first

Since Iteration 2, Mavigator is designed for, tested in and deployed to **phone browsers**. Publishing to the App Store costs $99 a year and needs a Mac or a paid build service, and the review cycle would slow us down (risk R-03). The website needs neither, and it updates for everyone the moment a change is merged into `main`.

- **Open it** in Safari or Chrome on your phone.
- **Add it to your Home Screen** (Safari: Share, then Add to Home Screen) to open it full screen like an app, with its own icon.
- **GPS needs HTTPS.** The live site has it. Off campus, long-press the map to drop a pin and use it as your location.

The code still builds for iOS and Android, but those builds are no longer tested.

## What works in Iteration 4

| Screen | State |
| --- | --- |
| **Map** | The whole campus and nearby apartments, from OpenStreetMap: 92 buildings, 12 athletic fields and outdoor spaces, 61 parking lots, streets and every walkway. Pan and pinch-zoom; a quick swipe keeps gliding. Tap a building for its card (name, category, abbreviation, other names), which sits over the map on a phone and beside it on a wide window. A button brings the map back to where you are. **Search** finds a building by name, code or other name, or a room like "NH 340", glides there and opens its card. Tap the empty search for the **nearest restroom** (any, men's, women's or all-gender), **vending machine** or other item and get a route to it. The 50 buildings with an indoor map have an **Inside** view in that popup: switch floors, tap a room, and go to it. Long-press to drop a pin. The **Report** (flag) button on a building's card sends a wrong or missing room or route to the team, no account needed. |
| **Routes** | One route screen for every destination, whether a class, a building or a room. A route starts from where you are standing when GPS puts you on campus; otherwise it asks, and you can always pick another starting point (your location, a dropped pin, your Home, or any building, residence hall, apartment or parking lot, with a search), choose **Walk** or **Bike**, and get the time, when you arrive, the distance and turn-by-turn directions. As you walk, the steps and the time count down along the same route; it is worked out again only if you leave it. The start building lights up green and the destination is marked with a red pin. **Avoid crowds** steers around the busy walkways west of the Central Library and south of the University Center on weekdays from 11 AM to 3 PM (less strongly on Fridays), shown as amber boxes, and says how much longer the detour is. |
| **Indoor navigation** | **Go inside** on a route opens the building's floor plan with the walk to the room, floor by floor: stairs and elevators, "Room 228 is on your left", and tap a step to see its floor. Routes stay in hallways and go through a room only when that is the only way in, such as an inner office. 50 buildings are mapped; each one's map downloads only when a route or popup needs it, so the site opens as fast as before. |
| **Schedule** | Classes have days of the week. A Su–Sa row shows one day's classes and opens on today. On today's list, cards show a green check when done, "In progress" with a green ring, and the next class with a yellow one. A wide window shows the whole week instead. Add a class with **+**: the form needs at least one day and asks before adding a class that overlaps another, or a room that isn't on the building's indoor map. Change or remove classes with **Edit** (a removal can be undone). Tap a class for its route. New users start with an empty schedule. **Import from MyMav** (Settings > Your Profile, or the Add class form): in MyMav, open Manage Classes > View My Classes, switch to **By Date**, select everything and copy it, then paste it, check the preview and add the classes. |
| **Parking** | The same map, with each lot colored for your parking pass at the current time: red where you may not park (other commuter zones open at 1 PM and the other upgrade lot at 12 PM, and the drawer says when), otherwise blue, green or yellow for how crowded it usually is (plenty of space, some space, likely full). There are seventeen passes, grouped by type: commuter, upgrade, reduced rate and remote, resident, short-term and visitor, Faculty/Staff, and Motorcycle. A drawer recommends the three best lots for your next class today, ranked by the walk plus the time to find a space, and warns when they're likely full; tapping one draws the walk. Tap a lot to see whether your pass may park there, or tap a building to park for it instead of your next class. |
| **Settings** | One page: Your Profile (schedule, MyMav import, parking permit, on-campus residence as Home), App Customization (theme, 12/24-hour time, miles or kilometers, Staff-only doors), How to use Mavigator, About (with **Privacy** and **Terms of use**), and **Reset Mavigator**, which deletes everything saved on this device and starts over as a new user. Every setting applies across the whole app. Developer (a test clock and test classes) appears only when running locally (`npx expo start`), never on the live site. |
| **First run** | A short welcome, shown once, and one-time tips for the map, the route's start point and the Parking tab. On a computer, / jumps to the search, the arrow keys and Enter pick a result, and Esc closes what is open. Settings > How to use Mavigator shows them again. |

**Saved in your browser:** the schedule, parking permit, theme, starting point, Home, distance units, time format and the Avoid crowds and Staff-only doors switches all survive a reload.

## Run it locally

You need [Node.js](https://nodejs.org/) (v24 was used to develop it).

```bash
git clone https://github.com/AntoVu/mavigator.git
cd mavigator
npm install
npx expo start --web
```

Open `http://localhost:8081/map`. In desktop Chrome, open the developer tools (F12) and turn on the device toolbar to see it at phone size.

**On your phone before deploying:** run `npx expo start --web --tunnel` and open the link it prints. Over your home Wi-Fi without the tunnel the page loads, but GPS won't, because it isn't HTTPS. You may need `npx expo login` first.

**Deploying:** every push to `main` runs `.github/workflows/deploy-web.yml`. It type-checks, runs the tests and builds the site with `npx expo export --platform web`, all three at once (`tools/deploy.sh`), and publishes it to GitHub Pages. Installed packages and what Metro, Jest and TypeScript worked out are kept between runs, so a push redoes only what it changed. To build from nothing, run the workflow by hand with **Ignore the saved caches** ticked.

## Run the tests

```bash
npm test           # Jest: 58 test files, 870 tests
npx tsc --noEmit   # type check
npx expo lint      # eslint
npm run verify     # what a deploy checks: types, tests and the build, side by side
```

All three should report no problems before a merge. Unit tests sit next to the code they test, in a `__tests__` folder. A `.test.ts` file runs in plain Node; name it `.test.tsx` when it needs React Native, which takes longer to start.

| Area | What the tests check |
| --- | --- |
| Routing (`src/routing/`) | Distances, the walkway graph, Dijkstra, real campus routes with believable distances and ETAs, walking and biking times, starting points, splitting a route at the building door, floors, room lookup, text directions (indoors too), parking recommendations and lot crowding (Fridays included), the nearest restroom or item, avoiding crowded walkways, loading buildings on demand, and distance formatting in both units. |
| Map (`src/components/map/`, `src/data/`) | Latitude/longitude to map coordinates, pinch-zoom math, the saved map view shared by the Map and Parking tabs, the legend, building and room search, map reports, and that releasing a drag doesn't count as a tap. |
| Schedule (`src/context/`, `src/components/schedule/`) | Time parsing, order, days of the week, today's statuses, overlap and validation checks, the class card, the Add Class form, and reading a pasted MyMav schedule (By Date, the older list layout, and a whole-page copy). |
| Parking (`src/constants/`, `src/components/parking/`) | What each pass may use and when: the 1 PM commuter and 12 PM upgrade switches, evenings and weekends (except Maverick Garage and Resident South), the resident and visitor passes, the Faculty/Staff lots, and that a lot no pass covers is closed to every pass. |
| Settings and saving (`src/state/`, `src/components/settings/`) | The shared settings, saving to and loading from the browser (including corrupt saved data), and time formatting. |
| Map data (`src/data/`, `tools/`) | The generated campus data is valid and routable, every traced floor stays connected, and the OpenStreetMap and indoor import rules work. |

### Manual test checklist (on a phone)

1. **Map:** pan, pinch, tap a building. Search for "NH 340" and for the nearest restroom. On Nedderman Hall, choose **Inside**, change floors, tap a room, then **Go to Room ___**.
2. **Route:** pick a start with the "From ___" chip. Switch Walk and Bike, open the directions, then **Go inside** and step through the floors. Back returns to where you came from.
3. **Schedule:** the day row opens on today. Add a class on two days and check that it shows on both. Add one that overlaps another and confirm the warning. Remove classes with Edit. Paste a MyMav schedule (By Date) into Import MyMav Schedule and add it.
4. **Avoid crowds:** running locally, in Settings > Developer, set the clock to a weekday around noon. Route from the University Center to the Central Library, turn on **Avoid crowds**, and check that the amber boxes appear and the route changes.
5. **Parking:** pick a pass. The lots change color. Open the drawer, check the ranking and any "likely full" warning, and tap a lot to see its walk. Tap a building and choose Park for this building.
6. **Settings:** switch Theme, Time Standard and Measurement Units and check that each changes the other screens. Reload the page and check that they stay.
7. **Home Screen app:** add it to your Home Screen, open it, and check that it fills the screen with no strip under the tab bar.

## Known limitations

- **Indoor maps:** 50 buildings are mapped: Nedderman Hall and the Engineering Research Building by hand, 44 drafted by our auto-trace script and reviewed by the team, and 4 still unreviewed drafts (SWSH, Vandergriff Hall, College Park Center, Science Hall) that may have wrong rooms or missing doors. Many buildings have no restrooms or items marked yet, so "nearest" searches only the ones that do. Some floors are in two pieces, so a route between them goes by stairs. Buildings without an evacuation diagram route to their nearest door.
- **Parking:** crowding is a fixed weekday schedule per lot from the team's own observations (Fridays fill later and empty earlier, weekends are quiet), not live data: UTA doesn't publish occupancy. The rules are our reading of the PATS parking maps, MavPark and UTA's Parking Finder, not official, and the app tells people to check UTA's official rules and the lot's signs before parking. Lots no pass covers (ADA, visitor pay, apartments) are red.
- **Saving:** settings and the schedule are saved in the browser you use, so they don't follow you to another phone.
- **Busy areas** are the two walkways and times the team chose, not measured crowd data.
- **MyMav import:** MyMav's By Date view shows when each class starts but not when it ends, so end times are estimated (80 minutes for Tuesday/Thursday classes, 50 otherwise), and it gives the class type ("Lecture") instead of the course title. Check them after importing; any class can be edited.
- **Testing:** the site has been tested in an emulated phone browser and spot-checked on phones. A full pass on a real iPhone and Android phone is still to do.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/app/` | The screens, one folder per tab (`map/`, `schedule/`, `parking/`, `settings/`). `+html.tsx` is the page the website loads into. |
| `src/components/` | UI by area: `map/` (campus and indoor maps, gestures), `routing/` (the shared route and indoor screens, directions, start picker), `schedule/`, `parking/`, `settings/`, and `ui/` (shared pieces such as the pull-up sheet, option rows and chips). |
| `src/hooks/` | `usePlaceRoute`, the one place routes are worked out for every tab, plus theme and location hooks. |
| `src/routing/` | The navigation engine: geometry, the walkway graph, Dijkstra, ETAs, directions, floors, starting points and parking recommendations. |
| `src/data/` | Campus and indoor map data. Mostly generated; see below. |
| `src/context/`, `src/state/` | The schedule, and the shared settings with browser saving. |
| `src/web/` | Small website versions of Reanimated, Gesture Handler, Worklets and react-native-svg, holding only what the app uses. `metro.config.js` puts them in the libraries' place on the web. **Using something new from one of those libraries means adding it here too.** |
| `src/constants/` | Colors, theme, campus bounds, building categories and parking permit rules. |
| `tools/osm/`, `tools/indoor/` | Import scripts that generate `src/data/` from OpenStreetMap and the indoor tracing. |
| `tools/pack/` | Packs the map data into the build, about seven times smaller, and fails the build if a single value would change. The `.ts` files in `src/data/` stay the source. |
| `public/` | Website files: the web app manifest and icons. |
| `developer_documents/` | Inception and iteration documents. |

### Where the map data comes from

`npm run import:osm` rebuilds everything in `src/data/` from OpenStreetMap plus three hand-maintained inputs that it never overwrites:
- `map-labels.ts`: names, abbreviations and lot numbers;
- `map-edits.json`: from our Campus Digitizer tool, which names, reshapes and traces places over UTA's parking map;
- `indoor-edits.json`: from our Indoor Digitizer, the hallways, doors, stairs and rooms traced over UTA's evacuation floor plans. Only the traced graph is in this repository, never the plans themselves. Team reviews go in `indoor-reviews/`, one file per building, and `npm run merge:reviews` folds them in before the import. The import writes one file per building to `src/data/indoor/`.

OpenStreetMap draws paths as lines that often stop just short of each other, and nothing in it says a parking lot can be walked across, so the import also joins them up (`tools/osm/join.ts`): paths that nearly meet, open lots from any side to any other, each door to the path it opens onto, and buildings with no mapped doors to the paths beside them. It never goes through a building, over a named street or over a line in `src/data/path-barriers.ts`, which is where to add a fence or the lots nobody can cross. Three more hand-kept files fill in what OpenStreetMap or our copy of it lacks: `traced-paths.ts` (walkways, and paths that are gone), `map-doors.ts` (doors) and `closures.ts` (construction: routes go around it, the app draws it, and deleting an entry reopens it). `npm run check:map` says what needs another look; [MAP_UPKEEP.md](developer_documents/MAP_UPKEEP.md) is the checklist for each semester. OpenStreetMap keeps changing, campus construction included: `npm run import:osm -- --refresh` gets today's version (look the map over afterwards), and `npm run join:paths` does only the joining, on data an older import wrote.

Iteration 1's hand-traced map was a median 865 ft out of place because of a calibration mistake, so Iteration 1.5 replaced it with OpenStreetMap.

## Credits

- Started from the [Expo](https://expo.dev) default template (MIT license, 650 Industries; see [LICENSE](LICENSE)).
- Maps are drawn with [react-native-svg](https://github.com/software-mansion/react-native-svg). Gestures use [react-native-gesture-handler](https://docs.swmansion.com/react-native-gesture-handler/) and [Reanimated](https://docs.swmansion.com/react-native-reanimated/). The native time picker uses [@react-native-community/datetimepicker](https://github.com/react-native-datetimepicker/datetimepicker).
- Map data is © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, made available under the [Open Database License](https://opendatacommons.org/licenses/odbl/). The files generated from it under `src/data/` are a derived database under the same license; the rest of this repository keeps its own license. The app credits this in Settings > About.
- Indoor routes were traced from UT Arlington's building evacuation diagrams (Environmental Health & Safety). The diagrams themselves are not included.
- Building names, abbreviations and the campus layout were cross-referenced with the UT Arlington campus map. Not affiliated with or endorsed by UTA.
- Parking permit zones and lot access were read from UTA Parking and Transportation Services' [Student Commuter Zones Parking Map](https://www.uta.edu/pats/news/2025/Student-Commuter-Zones-Parking-Map---20262.pdf) and its visitor, resident and employee maps, the MavPark permit pages and UTA's Parking Finder (Modii). Lot crowding times are the team's own observations.
- Tab bar icons are drawn in code for the website; the iOS and Android builds use the phones' own system icons.
- Not affiliated with or endorsed by UT Arlington. Privacy questions: see Settings > About > Privacy in the app.
- Generative AI (Claude, by Anthropic) was used to assist with code, research and documentation.
