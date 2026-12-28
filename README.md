# voyager-test

Where Voyager 1 and Voyager 2 are right now, with live counters, and their whole journey since 1977 in 3D: scrolling moves time and the camera follows. React, three.js, TypeScript and Vite, frontend only.

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check and build to dist/
npm test         # compare the positions with Horizons' own, check the camera and the record's list
npm run data     # download the positions again
npm run model    # download NASA's 3D model again
```

## Data

`src/data/horizons.json` holds positions and velocities from the [NASA/JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html), with the exact query next to each set and the date it was retrieved. The page interpolates between them in the browser and makes no requests to NASA.

The saved positions run from 1 October 2026 to 1 January 2031. After that the counters stop and the page says so; to extend them, change `STOP` in `scripts/fetch-horizons.mjs` and run `npm run data`.

`src/data/journey.json` holds both flights since launch, the planets and their orbits, also with every query. The requests are sent one at a time. Around each flyby the path is saved as seen from the planet: Horizons' Sun-centred planet positions come from a newer solution than the trajectories, and subtracting them would be up to 13,600 km off at Neptune. `src/data/flybys.json` has the closest approaches.

On a phone the journey uses `src/data/journey-light.json`, which `scripts/lighten.mjs` thins from the full file, and draws fewer pixels. When WebGL is not available or the visitor prefers reduced motion, the same thinned data makes a flat map with one still picture per step, and three.js is not loaded.

## The spacecraft

`/spacecraft/` is a page of its own, where the model can be turned and its main parts are explained. The journey uses the same model.

The model is [Voyager Probe (B)](https://science.nasa.gov/3d-resources/voyager-probe-b/) by NASA/Michael D. Carbajal, from NASA 3D Resources. `scripts/fetch-craft.mjs` downloads it, splits off and names the parts the page explains, and packs it into `src/assets/voyager.glb`; the shapes and textures are NASA's. `src/assets/voyager-still.webp` is NASA's own picture of it, shown when WebGL is not available.

## The Golden Record

`/golden-record/` explains the drawings on the record's cover and lists everything the record holds. It opens from the record on the spacecraft's model.

The list is a [jsudc](https://jsudc.dev) data view. There is no server: `src/record.ts` gives jsudc's client a `fetch` that answers from `src/data/golden-record.json`, and `src/Catalogue.tsx` draws the cards under a heading for each kind.

The greetings, music, most sounds and picture credits come from [NASA](https://science.nasa.gov/mission/voyager/golden-record-contents/), the order and some details of the pictures and sounds from [Wikipedia](https://en.wikipedia.org/wiki/Contents_of_the_Voyager_Golden_Record). There is no audio, because the music is copyrighted, and pictures are only linked where NASA shows them.

## The message

At the end of the page a visitor can write to Voyager 1 and follow the signal at the real speed of light. Nothing is transmitted and no request is made: the text and the time it was sent are kept in the browser's `localStorage`, so that the signal is still on its way after a reload.

## Photos

`src/assets/pale-blue-dot.webp` is the 2020 version of the Pale Blue Dot, [PIA23645](https://photojournal.jpl.nasa.gov/catalog/PIA23645), NASA/JPL-Caltech, scaled down. The flyby photos in `src/assets/flybys` were taken by the Voyagers and come from [NASA's Photojournal](https://science.nasa.gov/photojournal/), scaled down. All of them may be used with credit under the [JPL Image Use Policy](https://www.jpl.nasa.gov/jpl-image-use-policy).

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

The code is MIT licensed, see [LICENSE](LICENSE). The photo of the record cover is by NASA/JPL; the other photos are listed above. The 3D model of the spacecraft is by NASA/Michael D. Carbajal.
