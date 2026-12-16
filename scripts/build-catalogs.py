"""
ASTRAEUM — Offline Astronomical Catalog Compiler

Generates compact, 100% offline JSON datasets in public/assets/data/:
  - stars.json: Real Hipparcos / Yale BSC stars (HYG v3.8, J2000.0, mag <= 5.8)
    preserving HIP ID, RA/Dec (deg), apparent magnitude, B-V color index,
    proper motion (pmRA, pmDec in mas/yr), distance (light-years), constellation,
    IAU/proper name, and Bayer/Flamsteed designation.
  - constellations.json: All 88 official IAU constellations with J2000 stick-figure
    polylines (from d3-celestial, BSD-3-Clause) and brightest star metadata.
"""

from __future__ import annotations

import csv
import gzip
import io
import json
import math
import tarfile
import urllib.request
from pathlib import Path

HYG_URL = "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/v3/hyg_v38.csv.gz"
CELESTIAL_URL = "https://registry.npmjs.org/d3-celestial/-/d3-celestial-0.7.35.tgz"

MAG_LIMIT = 5.8
PC_TO_LY = 3.261563777


def fnum(val: str, default: float | None = None) -> float | None:
    if val is None or val == "":
        return default
    try:
        n = float(val)
        return n if math.isfinite(n) else default
    except ValueError:
        return default


def norm_ra_deg(lon_deg: float) -> float:
    return ((lon_deg % 360.0) + 360.0) % 360.0


def build_catalogs(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)

    print("Downloading HYG v3.8 (Hipparcos/Yale BSC/Gliese)...")
    hyg_gz = urllib.request.urlopen(HYG_URL, timeout=30).read()
    hyg_text = gzip.decompress(hyg_gz).decode("utf-8", errors="replace")

    print("Downloading d3-celestial (88 IAU constellation stick figures)...")
    cel_tgz = urllib.request.urlopen(CELESTIAL_URL, timeout=30).read()
    tf = tarfile.open(fileobj=io.BytesIO(cel_tgz), mode="r:gz")
    const_meta_raw = json.loads(tf.extractfile("package/data/constellations.json").read())
    const_lines_raw = json.loads(tf.extractfile("package/data/constellations.lines.json").read())

    # 1. Parse HYG stars (exclude Sol id=0, keep mag <= MAG_LIMIT)
    stars = []
    by_con: dict[str, list[dict]] = {}
    reader = csv.DictReader(io.StringIO(hyg_text))
    for row in reader:
        if row.get("proper") == "Sol" or row.get("id") == "0":
            continue
        mag = fnum(row.get("mag"))
        if mag is None or mag > MAG_LIMIT:
            continue
        ra_h = fnum(row.get("ra"))
        dec_d = fnum(row.get("dec"))
        if ra_h is None or dec_d is None:
            continue

        hip_raw = row.get("hip", "").strip()
        hip = int(float(hip_raw)) if hip_raw else 0
        ra_deg = round(norm_ra_deg(ra_h * 15.0), 4)
        dec_deg = round(dec_d, 4)
        bv = fnum(row.get("ci"))
        bv_r = round(bv, 2) if bv is not None else 0.0
        pmra = fnum(row.get("pmra"), 0.0) or 0.0
        pmdec = fnum(row.get("pmdec"), 0.0) or 0.0
        dist_pc = fnum(row.get("dist"))
        # HYG uses 100000 pc as sentinel for unknown parallax
        dist_ly = round(dist_pc * PC_TO_LY, 1) if (dist_pc is not None and 0 < dist_pc < 50000) else None
        con = (row.get("con") or "").strip()
        proper = (row.get("proper") or "").strip()
        bf = (row.get("bf") or "").strip()
        spect = (row.get("spect") or "").strip()[:6]

        stars.append({
            "hip": hip,
            "ra": ra_deg,
            "dec": dec_deg,
            "mag": round(mag, 2),
            "bv": bv_r,
            "pmra": round(pmra, 1),
            "pmdec": round(pmdec, 1),
            "ly": dist_ly,
            "con": con,
            "name": proper,
            "bf": bf,
            "spect": spect,
        })
        if con:
            by_con.setdefault(con.lower(), []).append(stars[-1])

    # Sort brightest first so GPU/LOD truncation simply slices the first N stars!
    stars.sort(key=lambda s: s["mag"])
    for con_list in by_con.values():
        con_list.sort(key=lambda s: s["mag"])

    # Compact tuple format:
    # [hip, raDeg, decDeg, mag, bv, pmRaMasYr, pmDecMasYr, distLy, con, name, bf, spect]
    compact_stars = [
        [
            s["hip"], s["ra"], s["dec"], s["mag"], s["bv"],
            s["pmra"], s["pmdec"], s["ly"], s["con"], s["name"], s["bf"], s["spect"],
        ]
        for s in stars
    ]

    stars_payload = {
        "meta": {
            "source": "HYG v3.8 (ESA Hipparcos / Yale BSC5 / Gliese)",
            "license": "CC-BY-SA-4.0",
            "epoch": "J2000.0",
            "magLimit": MAG_LIMIT,
            "fields": ["hip", "ra", "dec", "mag", "bv", "pmra", "pmdec", "ly", "con", "name", "bf", "spect"],
            "count": len(compact_stars),
        },
        "stars": compact_stars,
    }
    stars_path = out_dir / "stars.json"
    stars_path.write_text(json.dumps(stars_payload, separators=(",", ":")), encoding="utf-8")

    # 2. Build all 88 official IAU constellations (merging Serpens Caput + Cauda -> Ser)
    lines_by_id: dict[str, list] = {}
    for feat in const_lines_raw["features"]:
        cid = feat["id"]
        norm_id = "Ser" if cid in ("Ser1", "Ser2", "Ser") else cid
        for poly in feat["geometry"]["coordinates"]:
            pts = [[round(norm_ra_deg(lon), 3), round(lat, 3)] for lon, lat in poly]
            if len(pts) >= 2:
                lines_by_id.setdefault(norm_id, []).append(pts)

    constellations = []
    seen_ids: set[str] = set()
    for feat in const_meta_raw["features"]:
        raw_id = feat["id"]
        iau = "Ser" if raw_id in ("Ser1", "Ser2", "Ser") else raw_id
        if iau in seen_ids:
            continue
        seen_ids.add(iau)
        props = feat["properties"]
        lon, lat = feat["geometry"]["coordinates"]
        name = "Serpens" if iau == "Ser" else (props.get("en") or props.get("name") or iau)
        gen = props.get("gen") or ""
        rank = int(props.get("rank") or 3)

        con_stars = by_con.get(iau.lower(), [])
        brightest = []
        for s in con_stars[:4]:
            label = s["name"] or s["bf"] or (f"HIP {s['hip']}" if s["hip"] else iau)
            brightest.append({
                "name": label,
                "hip": s["hip"],
                "ra": s["ra"],
                "dec": s["dec"],
                "mag": s["mag"],
                "ly": s["ly"],
            })

        slug = name.lower().replace(" ", "-")
        constellations.append({
            "id": slug,
            "iau": iau,
            "name": name.upper(),
            "displayName": name,
            "genitive": gen,
            "rank": rank,
            "ra": round(norm_ra_deg(lon), 3),
            "dec": round(lat, 3),
            "brightest": brightest,
            "lines": lines_by_id.get(iau, []),
        })

    constellations.sort(key=lambda c: c["name"])
    const_payload = {
        "meta": {
            "source": "IAU 88 Constellations + d3-celestial stick figures + HYG v3.8 brightest stars",
            "license": "BSD-3-Clause / CC-BY-SA-4.0",
            "epoch": "J2000.0",
            "count": len(constellations),
        },
        "constellations": constellations,
    }
    const_path = out_dir / "constellations.json"
    const_path.write_text(json.dumps(const_payload, separators=(",", ":")), encoding="utf-8")

    attr_path = out_dir / "ATTRIBUTION.txt"
    attr_path.write_text(
        "ASTRAEUM Offline Astronomical Datasets Attribution\n"
        "==================================================\n\n"
        "1. stars.json\n"
        "   Source: HYG Database v3.8 (David Nash / Astronexus), compiling ESA Hipparcos,\n"
        "   Yale Bright Star Catalog (BSC5), and Gliese Catalog data at Epoch J2000.0.\n"
        "   License: Creative Commons Attribution-ShareAlike 4.0 International (CC-BY-SA-4.0)\n"
        "   URL: https://github.com/astronexus/HYG-Database\n\n"
        "2. constellations.json\n"
        "   Source: Official 88 IAU constellations and stick-figure polylines derived from\n"
        "   d3-celestial (Olaf Frohn) enriched with brightest star data from HYG v3.8.\n"
        "   License: BSD-3-Clause (d3-celestial) & CC-BY-SA-4.0 (HYG v3.8)\n"
        "   URL: https://github.com/ofrohn/d3-celestial\n",
        encoding="utf-8",
    )

    print(
        f"Generated {stars_path.name} ({stars_path.stat().st_size / 1024:.1f} KB, {len(compact_stars)} stars) "
        f"and {const_path.name} ({const_path.stat().st_size / 1024:.1f} KB, {len(constellations)} constellations)."
    )


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent
    build_catalogs(repo_root / "public" / "assets" / "data")
