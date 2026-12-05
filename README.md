# Seismic Simulator

Fully client-side earthquake scenario simulator (React + Vite + MapLibre). No backend.

**Live data sources (called directly from the browser):** USGS ComCat (recurrence), US Census TIGERweb 2020 block groups (population), Esri tiles (basemap).

## Run / test / build
```
npm install
npm test          # science unit tests (OpenQuake cross-check: tests/gmpe_vs_openquake.test.ts)
npm run dev
npm run build
```

## Publish on GitHub Pages
1. Create a GitHub repo, push this folder to `main`.
2. Settings → Pages → **Source: GitHub Actions**. The included workflow tests, builds and deploys; the site appears at `https://<user>.github.io/<repo>/`.

## Fault data (optional)
`python scripts/export_faults.py faults_clean.parquet` writes `public/data/faults.json`; commit it. Without it the fault panel says the dataset is not bundled.

See `METHODOLOGY.md` for models, constants and limitations.
