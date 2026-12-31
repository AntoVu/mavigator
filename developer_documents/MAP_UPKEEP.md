# Keeping the campus map right

Do this at the start of each semester (August, January, May), and when UTA posts a new parking map or announces construction. About an hour.

1. **`npm run check:map`.** It lists closures due another look, buildings nobody can reach, and buildings with no door on the map.
2. **Look for new construction.**
   - UTA's newest [parking maps](https://www.uta.edu/pats/maps/): "Construction Zone (No Entry)" is drawn in gray.
   - [Pardon our Progress](https://www.uta.edu/campus-ops/progress), [Parking and Transportation news](https://www.uta.edu/pats/news/) and The Shorthorn, for dates and which doors stay open.
   - [openstreetmap.org](https://www.openstreetmap.org/#map=18/32.7310/-97.1140): zoomed in, fences are thin gray lines and closed paths are dashed gray.
3. **Update `src/data/closures.ts`.** Add what is new, with its fence, where you read it and a date to look again. Move the date of what is still closed. Delete what has reopened.
4. **Get today's OpenStreetMap: `npm run import:osm -- --refresh`.** Read its report. It says which lines in `traced-paths.ts` OpenStreetMap now has too.
5. **Look it over in the app.** Walk these on the map: University Center to the Central Library, the Maverick Activities Center to Science Hall, Kalpana Chawla Hall to Engineering Research, SEIR to Business, and anything beside a closure you touched.
6. **`npm test`, then `npm run verify`.**

| What is wrong | Where to fix it |
| --- | --- |
| A walkway is missing, or one is drawn that is gone | `src/data/traced-paths.ts` |
| A route goes through a fence or water | `src/data/path-barriers.ts` |
| An area is closed for now | `src/data/closures.ts` |
| A building's door is missing | `src/data/map-doors.ts`, or the Indoor Digitizer if it has an indoor map |
| A building or lot changed shape or name | the Campus Digitizer (`map-edits.json`) or `map-labels.ts` |

Best of all, fix it on OpenStreetMap too, from what you saw yourself. Don't copy UTA's maps into it.

## When the University Center reopens (announced for late December 2028)

Deleting its closure lets routes use that ground again, but the old building is gone. It also needs:

- its new outline: refresh OpenStreetMap once the outline there is the new one;
- a new indoor map, from UTA's new evacuation diagrams, in the Indoor Digitizer. Until then, take the old west-half rooms out of `indoor-edits.json`;
- its new doors. Then delete its lines in `map-doors.ts` if the indoor map has them.
