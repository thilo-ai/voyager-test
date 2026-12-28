# voyager-test

Where Voyager 1 and Voyager 2 are right now, with live counters, and their whole journey since 1977 in 3D: scrolling moves time and the camera follows. React, three.js, TypeScript and Vite, frontend only.

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check and build to dist/
npm test         # compare the positions with Horizons' own, and check the camera
npm run data     # download the positions again
```

## Data

`src/data/horizons.json` holds positions and velocities from the [NASA/JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html), with the exact query next to each set and the date it was retrieved. The page interpolates between them in the browser and makes no requests to NASA.

The saved positions run from 1 October 2026 to 1 January 2031. After that the counters stop and the page says so; to extend them, change `STOP` in `scripts/fetch-horizons.mjs` and run `npm run data`.

`src/data/journey.json` holds both flights since launch, the planets and their orbits, also with every query. The requests are sent one at a time. Around each flyby the path is saved as seen from the planet: Horizons' Sun-centred planet positions come from a newer solution than the trajectories, and subtracting them would be up to 13,600 km off at Neptune. `src/data/flybys.json` has the closest approaches.

On a phone the journey uses `src/data/journey-light.json`, which `scripts/lighten.mjs` thins from the full file, and draws fewer pixels. When WebGL is not available or the visitor prefers reduced motion, the same thinned data makes a flat map with one still picture per step, and three.js is not loaded.

## Photos

The flyby photos in `src/assets/flybys` were taken by the Voyagers and come from [NASA's Photojournal](https://science.nasa.gov/photojournal/), scaled down. They may be used with credit under the [JPL Image Use Policy](https://www.jpl.nasa.gov/jpl-image-use-policy).

| File | Photojournal | Credit |
| --- | --- | --- |
| voyager1-jupiter | PIA00014 | NASA/JPL |
| voyager2-jupiter | PIA00459 | NASA/JPL |
| voyager1-saturn | PIA00335 | NASA/JPL/USGS |
| voyager2-saturn | PIA00347 | NASA/JPL/USGS |
| voyager2-uranus | PIA00143 | NASA/JPL |
| voyager2-neptune | PIA01492 | NASA/JPL |

## Deploy

Every push to `main` builds the site and copies it to https://voyager-test.demo.thilo-ai.com. The workflow needs the repository secrets `DEPLOY_JUMP_KEY`, `DEPLOY_KEY` and `DEPLOY_KNOWN_HOSTS`.

## License

The code is MIT licensed, see [LICENSE](LICENSE). The photo of the record cover is by NASA/JPL; the flyby photos are listed above.
