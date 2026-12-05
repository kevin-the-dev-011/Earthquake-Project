# Methodology

| Stage | Method | Source |
|---|---|---|
| Rupture size | log-linear regressions of surface rupture length / downdip width on Mw | Wells & Coppersmith (1994) |
| Ground motion (west of 104.5°W) | BSSA14 PGA, Rjb, Vs30 site term | Boore et al. (2014) |
| Ground motion (central/eastern US) | AB06 with 2011 stress-drop modification, Rrup ≥ 10 km | Atkinson & Boore (2006, 2011) |
| Intensity | PGA→MMI with magnitude/distance terms | Worden et al. (2012), as in ShakeMap |
| Population | Census 2020 block-group centroids (POP100) | US Census TIGERweb |
| Fatalities / economic loss | Φ(ln(MMI/θ)/β); US θ,β,α,G; MMI X folded into IX | Jaiswal & Wald (2010, 2013); usgs/pager `fatality.xml`, `economy.xml` |
| Uncertainty | lognormal, ln-σ = G (P10/P90 = ×/÷ exp(1.2816 G)) | PAGER |
| Alert level | deaths 1/100/1000; losses $1M/$100M/$1B | PAGER |
| Recurrence | Gutenberg–Richter, Aki–Utsu MLE on 0.1-binned magnitudes, Gardner–Knopoff declustering, Poisson | Aki (1965); Gardner & Knopoff (1974) |

GMPE implementations match OpenQuake hazardlib to < 1e-10 % (tests/gmpe_vs_openquake.test.ts).

## Generalisations (not from a published model)
- Time of day multiplies deaths by (indoor share ÷ 0.82): 95 % at 2 AM, 80 % at 2 PM, 65 % at 5 PM.
- Injuries ≈ 35 × deaths (ln-σ 0.7 on the ratio).
- Vs30 from coarse regional boxes (not site specific).
- Infrastructure damage uses a generic MMI→damage-ratio curve; personnel and replacement values are placeholders.

## Known limitations
Median ground motion only; no building inventory; deep (>25 km) events are heuristic; no liquefaction, landslides, fire, tsunami, aftershocks; Census data are 2020; recurrence from 50 years of catalogue cannot constrain large-event rates.
