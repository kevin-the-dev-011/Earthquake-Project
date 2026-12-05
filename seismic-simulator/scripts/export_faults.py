"""Convert faults_clean.parquet (columns: fault_id, fault_name, source, length_km, slip_rate, slip_sense, geometry)
to the compact public/data/faults.json used by the website.

    pip install geopandas pyarrow shapely
    python scripts/export_faults.py path/to/faults_clean.parquet

The parquet must carry line geometry (GeoParquet, EPSG:4326 or any CRS - it is reprojected). Lines are simplified
(~200 m) and rounded to 3 decimals so the file stays small enough for GitHub Pages.
"""
import json, sys
import geopandas as gpd

src = sys.argv[1] if len(sys.argv) > 1 else "faults_clean.parquet"
gdf = gpd.read_parquet(src)
if gdf.crs is not None and gdf.crs.to_epsg() != 4326:
    gdf = gdf.to_crs(4326)

def coords(geom):
    parts = list(geom.geoms) if geom.geom_type.startswith("Multi") else [geom]
    pts = []
    for g in parts:
        g = g.simplify(0.002)
        pts.extend([[round(y, 3), round(x, 3)] for x, y in g.coords])
    return pts

rows = []
for r in gdf.itertuples():
    if not (r.length_km and r.length_km > 0) or r.geometry is None or r.geometry.is_empty:
        continue
    slip = None if r.slip_rate != r.slip_rate else float(r.slip_rate)  # NaN -> None
    rows.append([str(r.fault_id), r.fault_name or "", r.source or "", round(float(r.length_km), 2), slip, r.slip_sense or "", coords(r.geometry)])

out = "public/data/faults.json"
with open(out, "w") as f:
    json.dump({"faults": rows}, f, separators=(",", ":"))
print(f"wrote {len(rows)} faults to {out}")
