# voyager-test

Where Voyager 1 and Voyager 2 are right now, with live counters. React, TypeScript and Vite, frontend only.

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check and build to dist/
npm test         # compare the calculation with Horizons' own distances
npm run data     # download the positions again
```

## Data

`src/data/horizons.json` holds positions and velocities from the [NASA/JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html), with the exact query next to each set and the date it was retrieved. The page interpolates between them in the browser and makes no requests to NASA.

The saved positions run from 1 October 2026 to 1 January 2031. After that the counters stop and the page says so; to extend them, change `STOP` in `scripts/fetch-horizons.mjs` and run `npm run data`.

## Deploy

Every push to `main` builds the site and copies it to https://voyager-test.demo.thilo-ai.com. The workflow needs the repository secrets `DEPLOY_JUMP_KEY`, `DEPLOY_KEY` and `DEPLOY_KNOWN_HOSTS`.

## License

The code is MIT licensed, see [LICENSE](LICENSE). The photo of the record cover is by NASA/JPL.
