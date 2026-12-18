"""
ASTRAEUM — Parametric 3D Luxury Horological Astrolabe CAD Generator v3 (Build123d + trimesh)

Full Haute Horlogerie Skeletonized Tourbillon Calibre ("ASTRAEUM Cal. 01"):
- 96 fine precision coin-edge flutes around a multi-tiered chamfered cylindrical case
- 3-tier recessed astronomical chamber housing a multi-layer 3D skeleton watch movement:
  * Openworked gunmetal mainplate with pierced apertures & peripheral screw bosses
  * Real meshing 3D involute-style gear train (champagne-gold & brushed silver-steel spoked wheels)
  * 6 o'clock open-heart flying Tourbillon cage, weighted oscillating Balance Wheel, & Escape Wheel
  * Sculpted high-polish silver-titanium upper skeleton bridges & arched balance cock
  * 11 glowing synthetic ruby/amethyst jewel bearings & 18 slotted micro-screws
- Slender machined outer gimbal halo with 4 sculpted cardinal compass lugs
- Machined vernier bezel with 60 fine tapered index bars
- Beveled smoked-amethyst crystal cartouches (XII..VIII + toggleable IX..XI)
- 70 sleek razor-thin 3D shattered crystal plates & flying splinters
- Faceted 3D cathedral/dauphine horological hands & tiered central tourbillon hub
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
import trimesh
from build123d import (
    Align,
    BuildPart,
    BuildSketch,
    Circle,
    Compound,
    Cylinder,
    Locations,
    Mode,
    Plane,
    PolarLocations,
    Polygon,
    Pos,
    Rectangle,
    Rot,
    Text,
    chamfer,
    extrude,
)

# ---------------------------------------------------------------------------
# Named Parametric Structural Dimensions (mm)
# ---------------------------------------------------------------------------
R_CASE_OUTER = 100.0
CASE_DEPTH = 24.0
Z_CASE_BACK = -22.0
Z_CASE_FRONT = 2.0
FLUTE_COUNT = 96           # Fine luxury watchmaker coin-edge knurling
FLUTE_RADIUS = 1.15

R_BEZEL_STEP = 98.4        # Stepped upper bezel shoulder
R_LEDGE_OUTER = 89.2       # Outer seat of beveled Roman crystal cartouches
Z_LEDGE_FLOOR = -6.2
R_CHAMBER = 69.2           # Deep recessed astronomical chamber inner wall
Z_CHAMBER_FLOOR = -17.5
R_INNER_WELL = 56.5        # Deep open-heart movement well
Z_INNER_WELL = -19.8

R_HALO_IN = 108.4
R_HALO_OUT = 111.2         # Sleeker, refined architectural outer gimbal ring
Z_HALO_BACK = -10.0
HALO_THICK = 3.2

R_VERNIER_IN = 90.0
R_VERNIER_OUT = 97.6
Z_VERNIER_BASE = 1.8
VERNIER_THICK = 1.8

R_DIAL_IN = 71.0
R_DIAL_OUT = 88.2
Z_DIAL_BASE = -5.8
DIAL_THICK = 7.8

R_GLYPH_IN = 58.6
R_GLYPH_OUT = 63.8
Z_GLYPH_BASE = -12.6
GLYPH_THICK = 2.0


def polar_xy(r: float, clock_deg: float) -> tuple[float, float]:
    """Clock angle (0 = +Y / 12 o'clock, increasing clockwise) -> Cartesian (x, y)."""
    rad = math.radians(90.0 - clock_deg)
    return (r * math.cos(rad), r * math.sin(rad))


def make_gear_profile_pts(
    teeth: int,
    pitch_r: float,
    addendum: float | None = None,
    dedendum: float | None = None,
    tooth_tip_ratio: float = 0.28,
    tooth_root_ratio: float = 0.54,
) -> list[tuple[float, float]]:
    """Generates a crisp horological gear outer contour (trapezoidal involute-like teeth)."""
    module = (2.0 * pitch_r) / teeth
    r_tip = pitch_r + (addendum if addendum is not None else module * 0.85)
    r_root = pitch_r - (dedendum if dedendum is not None else module * 1.05)

    pts: list[tuple[float, float]] = []
    step = (2.0 * math.pi) / teeth
    for i in range(teeth):
        a = i * step
        a0 = a - step * (tooth_root_ratio * 0.5)
        a1 = a - step * (tooth_tip_ratio * 0.5)
        a2 = a + step * (tooth_tip_ratio * 0.5)
        a3 = a + step * (tooth_root_ratio * 0.5)
        pts.append((r_root * math.cos(a0), r_root * math.sin(a0)))
        pts.append((r_tip * math.cos(a1), r_tip * math.sin(a1)))
        pts.append((r_tip * math.cos(a2), r_tip * math.sin(a2)))
        pts.append((r_root * math.cos(a3), r_root * math.sin(a3)))
    return pts


def build_spoked_gear(
    teeth: int,
    pitch_r: float,
    thickness: float = 2.2,
    spokes: int = 5,
    rim_width: float = 2.6,
    hub_r: float = 4.2,
    bore_r: float = 1.6,
    solid_web: bool = False,
    pierced_holes: int = 0,
):
    """Builds a real 3D horological gear wheel centered at local (0, 0, 0) for exact pivot rotation."""
    gear_pts = make_gear_profile_pts(teeth, pitch_r)
    module = (2.0 * pitch_r) / teeth
    r_root = pitch_r - module * 1.05
    r_inner_rim = max(hub_r + 2.2, r_root - rim_width)

    with BuildPart() as bp:
        with BuildSketch(Plane.XY):
            Polygon(gear_pts, align=None)
            if solid_web and pierced_holes > 0:
                hole_r = max(1.6, (r_inner_rim - hub_r) * 0.34)
                ring_r = (r_inner_rim + hub_r) * 0.52
                with PolarLocations(radius=ring_r, count=pierced_holes):
                    Circle(hole_r, mode=Mode.SUBTRACT)
            elif not solid_web and spokes > 0 and r_inner_rim > hub_r + 2.2:
                # Carve sector cutouts leaving crisp tapered horological spokes
                spoke_half_deg = max(4.5, min(9.5, 42.0 / spokes))
                sector_deg = 360.0 / spokes
                n_arc = 7
                for s in range(spokes):
                    a0 = s * sector_deg + spoke_half_deg
                    a1 = (s + 1) * sector_deg - spoke_half_deg
                    if a1 <= a0 + 4.0:
                        continue
                    outer_arc = [
                        (r_inner_rim * math.cos(math.radians(a0 + (a1 - a0) * (k / n_arc))),
                         r_inner_rim * math.sin(math.radians(a0 + (a1 - a0) * (k / n_arc))))
                        for k in range(n_arc + 1)
                    ]
                    inner_arc = [
                        (hub_r * math.cos(math.radians(a1 - (a1 - a0) * (k / n_arc))),
                         hub_r * math.sin(math.radians(a1 - (a1 - a0) * (k / n_arc))))
                        for k in range(n_arc + 1)
                    ]
                    Polygon(outer_arc + inner_arc, align=None, mode=Mode.SUBTRACT)
            if bore_r > 0.2:
                Circle(bore_r, mode=Mode.SUBTRACT)
        extrude(amount=thickness)

        # Raised stepped central collet & pinion flange
        with BuildSketch(Plane.XY.offset(thickness)):
            Circle(hub_r * 0.88)
            if bore_r > 0.2:
                Circle(bore_r, mode=Mode.SUBTRACT)
        extrude(amount=0.85)

    return bp.part


def build_escape_wheel(teeth: int = 15, pitch_r: float = 9.0, thickness: float = 1.6):
    """Swept Swiss club-tooth escapement wheel centered at (0, 0, 0)."""
    pts: list[tuple[float, float]] = []
    step = (2.0 * math.pi) / teeth
    r_root = pitch_r * 0.68
    r_tip = pitch_r * 1.06
    for i in range(teeth):
        a = i * step
        pts.append((r_root * math.cos(a), r_root * math.sin(a)))
        pts.append((r_tip * math.cos(a + step * 0.28), r_tip * math.sin(a + step * 0.28)))
        pts.append((r_tip * math.cos(a + step * 0.42), r_tip * math.sin(a + step * 0.42)))
        pts.append((r_root * math.cos(a + step * 0.36), r_root * math.sin(a + step * 0.36)))

    with BuildPart() as bp:
        with BuildSketch(Plane.XY):
            Polygon(pts, align=None)
            Circle(r_root * 0.72, mode=Mode.SUBTRACT)
            for s in range(3):
                ang = s * 120.0
                with Locations(Rot(0, 0, ang)):
                    Rectangle(r_root * 1.48, 1.05)
            Circle(2.4)
            Circle(1.0, mode=Mode.SUBTRACT)
        extrude(amount=thickness)
    return bp.part


def build_balance_wheel(radius: float = 15.8, thickness: float = 2.0):
    """Oscillating free-sprung Glucydur-style balance wheel with 16 timing poise screws & hairspring."""
    with BuildPart() as bp:
        # Outer rim + 3 tapered spokes + central balance staff collet
        with BuildSketch(Plane.XY):
            Circle(radius)
            Circle(radius - 2.3, mode=Mode.SUBTRACT)
            for s in range(3):
                with Locations(Rot(0, 0, s * 120.0 + 30.0)):
                    Rectangle(radius * 1.88, 1.55)
            Circle(4.4)
            Circle(1.4, mode=Mode.SUBTRACT)
        extrude(amount=thickness)

        # 16 peripheral horological poise timing weights around the balance rim
        with BuildSketch(Plane.XY.offset(0.2)):
            with PolarLocations(radius=radius + 0.55, count=16):
                Circle(0.82)
        extrude(amount=thickness - 0.4)

        # Concentric spiral hairspring rings hovering slightly above the hub
        with BuildSketch(Plane.XY.offset(thickness + 0.2)):
            for r_coil in (6.2, 8.2, 10.2):
                Circle(r_coil + 0.35)
                Circle(r_coil - 0.35, mode=Mode.SUBTRACT)
        extrude(amount=0.55)

    return bp.part


def build_tourbillon_cage(radius: float = 17.4, thickness: float = 1.65):
    """Sculpted 3-arm flying tourbillon carriage rotating over the balance wheel."""
    with BuildPart() as bp:
        with BuildSketch(Plane.XY):
            Circle(radius)
            Circle(radius - 1.5, mode=Mode.SUBTRACT)
            for s in range(3):
                deg = s * 120.0
                with Locations(Rot(0, 0, deg)):
                    # Swept double-curved lyre arm
                    Polygon(
                        [
                            (2.8, 0.9),
                            (radius * 0.52, 2.3),
                            (radius - 1.0, 1.0),
                            (radius - 1.0, -1.0),
                            (radius * 0.52, -2.3),
                            (2.8, -0.9),
                        ],
                        align=None,
                    )
                    with Locations((radius * 0.52, 0.0)):
                        Circle(1.15, mode=Mode.SUBTRACT)
            Circle(4.8)
            Circle(2.2, mode=Mode.SUBTRACT)
        extrude(amount=thickness)
    return bp.part


def build_skeleton_mainplate():
    """Deep openworked gunmetal mainplate anchoring the entire skeleton calibre inside the well."""
    z0 = -18.8
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            # Outer perimeter mounting flange inside the 56.5mm well
            Circle(56.2)
            Circle(50.2, mode=Mode.SUBTRACT)

            # Scalloped horological edge lobes around perimeter
            with PolarLocations(radius=51.8, count=12):
                Circle(2.8)

            # Structural skeleton ribs connecting all pivot arbors
            rib_segments = [
                ((0.0, 0.0), (-23.5, 28.0), 4.2),
                ((0.0, 0.0), (24.15, 21.75), 4.0),
                ((0.0, 0.0), (34.5, -2.1), 3.6),
                ((0.0, 0.0), (-28.4, -17.75), 3.8),
                ((-28.4, -17.75), (-43.65, 3.95), 3.4),
                ((0.0, 0.0), (0.0, -32.5), 4.4),
                ((0.0, -32.5), (17.2, -29.5), 3.4),
                ((-23.5, 28.0), (24.15, 21.75), 3.6),
                ((24.15, 21.75), (34.5, -2.1), 3.4),
                ((34.5, -2.1), (17.2, -29.5), 3.2),
                ((-28.4, -17.75), (0.0, -32.5), 3.4),
                ((-43.65, 3.95), (-23.5, 28.0), 3.2),
                ((-23.5, 28.0), (-34.0, 42.0), 4.2),
                ((24.15, 21.75), (38.0, 38.0), 4.2),
                ((34.5, -2.1), (52.5, -3.0), 4.2),
                ((0.0, -32.5), (0.0, -52.5), 4.8),
                ((-28.4, -17.75), (-45.5, -28.0), 4.2),
                ((-43.65, 3.95), (-52.5, 8.0), 4.0),
            ]
            for (x0, y0), (x1, y1), w in rib_segments:
                mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
                dx, dy = x1 - x0, y1 - y0
                length = math.hypot(dx, dy)
                ang = math.degrees(math.atan2(dy, dx))
                with Locations(Pos(mx, my) * Rot(0, 0, ang)):
                    Rectangle(length, w)

            # Pivot bosses at every gear arbor
            for px, py, r_boss in [
                (0.0, 0.0, 7.6),
                (-23.5, 28.0, 6.4),
                (24.15, 21.75, 5.4),
                (34.5, -2.1, 4.8),
                (-28.4, -17.75, 5.4),
                (-43.65, 3.95, 4.6),
                (0.0, -32.5, 6.2),
                (17.2, -29.5, 4.4),
            ]:
                with Locations((px, py)):
                    Circle(r_boss)

            # Open-heart circular framing ring around the 6 o'clock tourbillon aperture
            with Locations((0.0, -32.5)):
                Circle(19.6)
                Circle(16.8, mode=Mode.SUBTRACT)

            # Pierced weight-reduction eyelets on outer perimeter
            with PolarLocations(radius=53.0, count=24):
                Circle(0.85, mode=Mode.SUBTRACT)

        extrude(amount=2.8)
    return bp.part


def build_upper_skeleton_bridges():
    """High-polish openworked silver-titanium skeleton bridges arcing above the gear train."""
    z0 = -5.4
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            # 1. Outer bezel retaining ring with delicate scrollwork cutouts
            Circle(56.8)
            Circle(52.4, mode=Mode.SUBTRACT)

            # 2. Upper Mainspring & Center Train Bridge (10:30 -> 1:30 sweeping arch)
            bridge_ribs = [
                # Upper sweeping crown bridge
                ((-42.0, 32.0), (-23.5, 28.0), 5.4),
                ((-23.5, 28.0), (0.0, 26.0), 4.6),
                ((0.0, 26.0), (24.15, 21.75), 4.6),
                ((24.15, 21.75), (44.0, 29.0), 5.2),
                # Right gear-train skeleton bridge (2:00 -> 4:30)
                ((24.15, 21.75), (21.6, 8.6), 4.2),
                ((21.6, 8.6), (34.5, -2.1), 4.4),
                ((34.5, -2.1), (53.5, -2.5), 4.8),
                ((34.5, -2.1), (17.2, -29.5), 3.6),
                ((17.2, -29.5), (36.0, -40.0), 4.4),
                # Left baroque scroll bridge (7:30 -> 10:00)
                ((-46.0, -26.0), (-28.4, -17.75), 5.0),
                ((-28.4, -17.75), (-19.8, 12.2), 4.2),
                ((-19.8, 12.2), (-43.65, 3.95), 4.0),
                ((-43.65, 3.95), (-53.8, 8.5), 4.6),
                # Central arched cross-cock linking center spindle to upper & lower bridges
                ((-19.8, 12.2), (0.0, 0.0), 3.8),
                ((0.0, 0.0), (21.6, 8.6), 3.8),
                # Iconic 6 o'clock twin-foot Tourbillon Balance Cock!
                ((-24.0, -47.0), (-15.5, -36.5), 4.2),
                ((-15.5, -36.5), (0.0, -32.5), 3.6),
                ((0.0, -32.5), (15.5, -36.5), 3.6),
                ((15.5, -36.5), (24.0, -47.0), 4.2),
            ]
            for (x0, y0), (x1, y1), w in bridge_ribs:
                mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
                dx, dy = x1 - x0, y1 - y0
                length = math.hypot(dx, dy)
                ang = math.degrees(math.atan2(dy, dx))
                with Locations(Pos(mx, my) * Rot(0, 0, ang)):
                    Rectangle(length, w)

            # Circular jewel chaton housings & screw pads along the bridges
            chaton_pads = [
                (-23.5, 28.0, 5.2),
                (24.15, 21.75, 4.6),
                (34.5, -2.1, 4.4),
                (-28.4, -17.75, 4.8),
                (-43.65, 3.95, 4.2),
                (21.6, 8.6, 4.2),
                (-19.8, 12.2, 4.2),
                (0.0, -32.5, 5.2),
                (17.2, -29.5, 4.0),
                (0.0, 26.0, 4.4),
            ]
            for px, py, r_pad in chaton_pads:
                with Locations((px, py)):
                    Circle(r_pad)

            # Pierced circular openings inside bridge spans for true skeleton openwork
            for px, py, r_hole in [
                (-12.0, 27.0, 1.3),
                (12.0, 24.0, 1.3),
                (28.5, 11.0, 1.2),
                (-24.2, -3.5, 1.2),
                (26.5, -16.5, 1.15),
                (-34.0, 29.8, 1.4),
                (34.5, 25.5, 1.4),
                (-37.5, -22.0, 1.3),
                (-10.5, -34.5, 1.0),
                (10.5, -34.5, 1.0),
            ]:
                with Locations((px, py)):
                    Circle(r_hole, mode=Mode.SUBTRACT)

            # Open jewel apertures so ruby jewels seat cleanly inside each bridge boss
            for px, py, r_ap in [
                (-23.5, 28.0, 2.7),
                (24.15, 21.75, 2.3),
                (34.5, -2.1, 2.1),
                (-28.4, -17.75, 2.4),
                (-43.65, 3.95, 2.0),
                (21.6, 8.6, 2.0),
                (-19.8, 12.2, 2.0),
                (0.0, -32.5, 2.8),
                (17.2, -29.5, 1.9),
                (0.0, 26.0, 2.1),
            ]:
                with Locations((px, py)):
                    Circle(r_ap, mode=Mode.SUBTRACT)

        extrude(amount=2.4)
    return bp.part


def build_ruby_jewels():
    """10 faceted glowing synthetic ruby/amethyst watch jewel bearings set in the bridge pivots."""
    z0 = -4.2
    jewel_positions = [
        (-23.5, 28.0, 2.85),
        (24.15, 21.75, 2.45),
        (34.5, -2.1, 2.25),
        (-28.4, -17.75, 2.55),
        (-43.65, 3.95, 2.15),
        (21.6, 8.6, 2.15),
        (-19.8, 12.2, 2.15),
        (0.0, -32.5, 2.95),
        (17.2, -29.5, 2.05),
        (0.0, 26.0, 2.25),
    ]
    solids = []
    for px, py, r_j in jewel_positions:
        with BuildPart() as bp:
            with BuildSketch(Plane.XY.offset(z0)):
                Circle(r_j)
                Circle(r_j * 0.34, mode=Mode.SUBTRACT)
            extrude(amount=1.9, taper=14.0)
        solids.append(bp.part.moved(Pos(px, py, 0.0)))
    return Compound(solids)


def build_micro_screws():
    """18 chamfered watchmaker micro-screws pinning the skeleton bridges & perimeter bezel."""
    z0 = -3.2
    screw_positions = [
        (-42.0, 32.0, 1.7),
        (44.0, 29.0, 1.7),
        (53.5, -2.5, 1.6),
        (36.0, -40.0, 1.7),
        (-46.0, -26.0, 1.7),
        (-53.8, 8.5, 1.6),
        (-24.0, -47.0, 1.75),
        (24.0, -47.0, 1.75),
        (0.0, 54.4, 1.5),
        (27.2, 47.1, 1.5),
        (47.1, 27.2, 1.5),
        (54.4, 0.0, 1.5),
        (47.1, -27.2, 1.5),
        (0.0, -54.4, 1.5),
        (-47.1, -27.2, 1.5),
        (-54.4, 0.0, 1.5),
        (-47.1, 27.2, 1.5),
        (-27.2, 47.1, 1.5),
    ]
    solids = []
    for idx, (px, py, r_s) in enumerate(screw_positions):
        with BuildPart() as bp:
            with BuildSketch(Plane.XY.offset(z0)):
                Circle(r_s)
            extrude(amount=1.1, taper=8.0)
            # Crisp watchmaker screwdriver slot across the screw head
            with BuildSketch(Plane.XY.offset(z0 + 0.55)):
                with Locations(Rot(0, 0, (idx * 37) % 180)):
                    Rectangle(r_s * 2.2, 0.42)
            extrude(amount=0.8, mode=Mode.SUBTRACT)
        solids.append(bp.part.moved(Pos(px, py, 0.0)))
    return Compound(solids)


def build_cylinder_case():
    """Multi-tiered machined watch-case drum with 96 fine flutes, chamfered rims, and 3-tier chamber."""
    with BuildPart() as bp:
        # Rear caseback shoulder
        with Locations((0, 0, Z_CASE_BACK)):
            Cylinder(
                radius=R_CASE_OUTER - 1.2,
                height=3.4,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )

        # Main fluted cylindrical barrel body
        with Locations((0, 0, Z_CASE_BACK + 2.4)):
            Cylinder(
                radius=R_CASE_OUTER,
                height=CASE_DEPTH - 4.4,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )

        # Upper chamfered bezel crown collar
        with Locations((0, 0, Z_CASE_FRONT - 2.4)):
            Cylinder(
                radius=R_BEZEL_STEP,
                height=2.4,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )

        # Crisp chamfers on outer front and rear rims
        top_edge = bp.edges().filter_by(lambda e: abs(e.center().Z - Z_CASE_FRONT) < 0.2 and e.radius > 94.0)
        bot_edge = bp.edges().filter_by(lambda e: abs(e.center().Z - Z_CASE_BACK) < 0.2 and e.radius > 94.0)
        chamfer(top_edge, length=1.2)
        chamfer(bot_edge, length=1.4)

        # Tier 1: Crystal dial shelf (r = 89.2, z = -6.2)
        with Locations((0, 0, Z_LEDGE_FLOOR)):
            Cylinder(
                radius=R_LEDGE_OUTER,
                height=CASE_DEPTH,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # Tier 2: Deep astronomical inner chamber (r = 69.2, z = -17.5)
        with Locations((0, 0, Z_CHAMBER_FLOOR)):
            Cylinder(
                radius=R_CHAMBER,
                height=CASE_DEPTH,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # Tier 3: Deep open-heart movement well (r = 56.5, z = -19.8)
        with Locations((0, 0, Z_INNER_WELL)):
            Cylinder(
                radius=R_INNER_WELL,
                height=CASE_DEPTH,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # 96 precision longitudinal coin-edge flutes carved around the exterior barrel
        flute_h = CASE_DEPTH - 5.6
        with Locations((0, 0, Z_CASE_BACK + 2.8)):
            with PolarLocations(radius=R_CASE_OUTER + 0.25, count=FLUTE_COUNT):
                Cylinder(
                    radius=FLUTE_RADIUS,
                    height=flute_h,
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )

    return bp.part


def build_outer_halo():
    """Slender machined outer orbital gimbal ring with 4 sculpted cardinal diamond lugs."""
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_HALO_BACK)):
            Circle(R_HALO_OUT)
            Circle(R_HALO_IN, mode=Mode.SUBTRACT)
            for deg in (0, 90, 180, 270):
                p_out = polar_xy(R_HALO_OUT + 5.0, deg)
                p_in = polar_xy(R_HALO_IN - 2.0, deg)
                p_l = polar_xy((R_HALO_IN + R_HALO_OUT) * 0.5, deg - 1.8)
                p_r = polar_xy((R_HALO_IN + R_HALO_OUT) * 0.5, deg + 1.8)
                Polygon([p_out, p_r, p_in, p_l], align=None)
        extrude(amount=HALO_THICK, taper=4.0)
    return bp.part


def build_vernier_ring():
    """Precision milled vernier bezel ring with 60 tapered raised index bars."""
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_VERNIER_BASE)):
            Circle(R_VERNIER_OUT)
            Circle(R_VERNIER_IN, mode=Mode.SUBTRACT)
        extrude(amount=VERNIER_THICK, taper=5.0)

        with BuildSketch(Plane.XY.offset(Z_VERNIER_BASE + VERNIER_THICK)):
            for i in range(60):
                deg = i * 6.0
                is_major = i % 5 == 0
                r_in = R_VERNIER_IN + (0.7 if is_major else 2.5)
                r_out = R_VERNIER_OUT - 0.7
                half_w = 0.62 if is_major else 0.30
                cx, cy = polar_xy((r_in + r_out) * 0.5, deg)
                with Locations(Pos(cx, cy) * Rot(0, 0, -deg)):
                    Rectangle(half_w * 2.0, r_out - r_in)
        extrude(amount=0.95, taper=10.0)
    return bp.part


ROMAN_FONT_PATH = "C:/Windows/Fonts/pala.ttf"
ROMAN_HOURS = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]


def make_sector_cartouche(
    center_deg: float,
    label: str,
    span_deg: float = 27.4,
    r_in: float = R_DIAL_IN,
    r_out: float = R_DIAL_OUT,
):
    """Creates a beveled crystal cartouche with a physically 3D-engraved Roman numeral groove + recessed inlay."""
    half = span_deg * 0.5
    a0 = center_deg - half
    a1 = center_deg + half
    n_arc = 14

    outer_pts = [polar_xy(r_out, a0 + (a1 - a0) * (i / n_arc)) for i in range(n_arc + 1)]
    inner_pts = [polar_xy(r_in, a1 - (a1 - a0) * (i / n_arc)) for i in range(n_arc + 1)]
    # Reverse winding to CCW (+Z normal) so tapered extrusion rises cleanly from Z_DIAL_BASE (-5.8) to +2.0 mm
    poly_pts = list(reversed(outer_pts + inner_pts))

    z_top = Z_DIAL_BASE + DIAL_THICK  # +2.0 mm
    engrave_depth = 1.35
    r_mid = (r_in + r_out) * 0.5
    cx, cy = polar_xy(r_mid, center_deg)
    # Keep bottom numerals (IV..VIII) right-side-up for natural horological legibility
    rot_z = -(center_deg + 180.0) if (90.0 < center_deg < 270.0) else -center_deg
    font_size = 7.4 if len(label) >= 4 else (8.1 if len(label) == 3 else 8.7)

    # 1. Crystal cartouche with physically Boolean-carved 3D intaglio Roman numeral + diamond grooves
    with BuildPart() as bp_crystal:
        with BuildSketch(Plane.XY.offset(Z_DIAL_BASE)):
            Polygon(poly_pts, align=None)
        extrude(amount=DIAL_THICK, taper=7.5)

        with BuildSketch(Plane.XY.offset(z_top - engrave_depth)):
            with Locations(Pos(cx, cy) * Rot(0, 0, rot_z)):
                Text(label, font_size=font_size, font_path=ROMAN_FONT_PATH, align=(Align.CENTER, Align.CENTER))
                for dx in (-11.6, 11.6):
                    with Locations((dx, 0.0)):
                        Polygon([(0.0, 0.85), (0.85, 0.0), (0.0, -0.85), (-0.85, 0.0)], align=None)
        extrude(amount=engrave_depth + 0.25, mode=Mode.SUBTRACT)

    # 2. Recessed brushed metallic inlay seated deep at the floor of the carved 3D groove (0.95mm below surface)
    with BuildPart() as bp_inlay:
        with BuildSketch(Plane.XY.offset(z_top - engrave_depth + 0.04)):
            with Locations(Pos(cx, cy) * Rot(0, 0, rot_z)):
                Text(label, font_size=font_size, font_path=ROMAN_FONT_PATH, align=(Align.CENTER, Align.CENTER))
                for dx in (-11.6, 11.6):
                    with Locations((dx, 0.0)):
                        Polygon([(0.0, 0.85), (0.85, 0.0), (0.0, -0.85), (-0.85, 0.0)], align=None)
        extrude(amount=0.38)

    return bp_crystal.part, bp_inlay.part


def build_dial_cartouches():
    """Returns (intact_main, intact_upper_left, inlay_main, inlay_upper_left)."""
    main_solids = []
    upper_left_solids = []
    inlay_main = []
    inlay_upper_left = []
    for idx in range(12):
        crystal_solid, inlay_solid = make_sector_cartouche(idx * 30.0, ROMAN_HOURS[idx])
        if idx in (9, 10, 11):
            upper_left_solids.append(crystal_solid)
            inlay_upper_left.append(inlay_solid)
        else:
            main_solids.append(crystal_solid)
            inlay_main.append(inlay_solid)
    return (
        Compound(main_solids),
        Compound(upper_left_solids),
        Compound(inlay_main),
        Compound(inlay_upper_left),
    )


def build_crystal_shards():
    """Dense, crowded, widely dispersed 3D beveled shattered crystal glass plates & flying splinters (~180 pieces)."""
    shard_specs = [
        # --- Lower-left snapped rim off VIII (244..280 deg) ---
        ([(254.0, 71.0), (262.0, 72.0), (259.5, 80.5), (264.0, 88.5), (254.5, 87.8)], -2.5, 2.8, 2.0, -3.0, 0.0),
        ([(247.5, 91.5), (255.5, 89.0), (258.0, 97.5), (249.5, 101.0)], -9.0, 2.0, 8.0, -9.0, 4.0),
        ([(265.5, 87.5), (276.5, 84.5), (281.5, 96.5), (271.5, 103.0), (264.0, 95.5)], 1.5, 2.6, -7.0, -11.0, 5.0),
        ([(262.5, 71.5), (271.5, 70.5), (273.0, 79.5), (264.5, 82.5)], -14.5, 2.1, -6.0, 10.0, -3.0),
        ([(268.5, 58.0), (279.0, 63.5), (274.5, 68.5), (267.0, 63.0)], -10.5, 1.8, 9.0, -8.0, -6.0),
        ([(274.0, 109.0), (288.5, 104.0), (291.5, 108.5), (278.0, 121.0)], -7.0, 2.0, 13.0, 10.0, -8.0),
        ([(259.5, 105.5), (268.5, 102.5), (270.5, 110.0), (261.5, 114.5)], 4.5, 1.9, -12.0, -8.0, 9.0),
        ([(243.5, 102.0), (251.0, 99.0), (253.5, 107.0), (245.5, 110.5)], -4.0, 1.8, 11.0, -13.0, -6.0),
        ([(252.0, 79.0), (258.5, 77.0), (260.0, 85.0), (253.0, 87.0)], 5.8, 1.9, -9.0, 12.0, 7.0),
        ([(267.0, 76.5), (275.5, 74.0), (278.0, 83.0), (269.5, 85.5)], 4.2, 2.1, 8.0, -7.0, -4.0),

        # --- Mid-fracture dense overlapping cluster (278..296 deg) ---
        ([(286.0, 74.0), (293.0, 71.0), (293.5, 79.0)], -15.5, 1.8, -11.0, 14.0, 7.0),
        ([(281.0, 83.0), (289.0, 81.0), (290.5, 90.0), (283.0, 92.5)], 5.5, 2.2, 10.0, -12.0, -5.0),
        ([(282.5, 57.0), (290.5, 55.0), (292.0, 62.5), (284.5, 64.5)], -5.5, 1.7, -9.0, 8.0, 11.0),
        ([(285.5, 117.0), (295.5, 112.5), (298.0, 119.0), (288.5, 125.0)], -12.0, 2.0, 14.0, 9.0, -10.0),
        ([(276.0, 94.0), (284.5, 91.0), (287.0, 99.5), (279.0, 102.0)], -8.5, 2.0, -12.0, -9.0, 6.0),
        ([(278.5, 69.0), (286.0, 66.5), (288.0, 74.5), (280.5, 76.5)], 2.8, 2.1, 7.0, 11.0, -8.0),
        ([(289.5, 96.5), (298.0, 93.0), (300.0, 101.0), (292.0, 104.5)], -3.5, 2.0, 10.0, -11.0, 4.0),
        ([(272.0, 124.0), (283.0, 119.5), (285.5, 125.5), (275.5, 132.5)], 3.5, 1.8, -14.0, 12.0, -9.0),

        # --- Upper-left X heavy shatter zone (294..324 deg) ---
        ([(297.5, 81.0), (308.5, 78.0), (313.0, 86.5), (301.0, 92.0)], -16.5, 2.3, 8.0, 12.0, -5.0),
        ([(294.5, 66.0), (306.5, 63.0), (311.0, 70.5), (304.5, 75.5), (309.5, 80.5), (298.0, 82.5), (292.0, 74.5)], 3.0, 2.8, -8.0, -9.0, 6.0),
        ([(295.5, 107.5), (313.0, 101.0), (317.0, 105.0), (303.5, 118.0), (294.0, 123.0)], -4.5, 2.2, 12.0, -14.0, -7.0),
        ([(302.0, 93.0), (312.0, 89.5), (314.5, 97.5), (304.5, 101.0)], 6.5, 2.0, -10.0, -13.0, 8.0),
        ([(311.5, 56.0), (320.0, 60.5), (311.5, 65.5), (308.5, 60.5)], 8.0, 1.7, -14.0, 11.0, 10.0),
        ([(315.0, 91.0), (325.0, 88.0), (328.5, 96.5), (318.5, 99.0)], -11.0, 2.1, 9.0, 11.0, -6.0),
        ([(309.5, 115.5), (320.5, 111.5), (323.0, 118.5), (313.0, 124.0)], -2.0, 2.0, -13.0, 10.0, -9.0),
        ([(299.0, 72.0), (307.0, 69.5), (309.5, 77.5), (301.5, 80.0)], -7.5, 2.0, 11.0, -8.0, -4.0),
        ([(306.5, 83.5), (315.5, 80.5), (318.0, 88.5), (309.0, 91.0)], 4.8, 2.1, -9.0, 13.0, 5.0),
        ([(313.0, 71.0), (322.0, 68.5), (324.5, 76.0), (315.5, 78.5)], -12.5, 2.0, 7.0, -11.0, 8.0),
        ([(291.0, 131.0), (302.5, 126.5), (305.0, 132.5), (294.0, 139.0)], -6.0, 1.8, 15.0, -12.0, -11.0),
        ([(305.0, 134.0), (316.0, 129.0), (318.5, 135.5), (308.5, 141.5)], 4.0, 1.7, -14.0, 14.0, 9.0),

        # --- Upper XI..XII shatter tail & outward spray (323..358 deg) ---
        ([(324.0, 70.0), (336.5, 68.5), (339.0, 76.5), (331.5, 83.0), (322.5, 78.5)], 2.2, 2.6, -6.0, -8.0, 3.0),
        ([(327.5, 102.0), (341.5, 97.0), (345.0, 100.5), (332.0, 113.0)], -6.5, 1.9, 11.0, -10.0, -5.0),
        ([(323.0, 83.0), (331.5, 81.0), (333.5, 89.5), (325.0, 91.0)], -15.0, 2.0, 7.0, 13.0, 5.0),
        ([(341.5, 71.0), (347.5, 70.5), (348.0, 81.0), (343.5, 77.5)], -2.5, 2.7, 2.0, -2.0, 0.0),
        ([(339.0, 111.0), (349.0, 107.0), (350.0, 113.0), (342.0, 116.5)], -12.5, 1.8, -10.0, 13.0, 6.0),
        ([(345.0, 89.0), (353.5, 86.5), (355.0, 93.5), (347.5, 96.0)], 4.8, 1.8, 9.0, -11.0, -4.0),
        ([(332.0, 87.5), (340.5, 85.0), (342.5, 92.5), (334.5, 95.0)], -4.0, 2.0, -8.0, -12.0, 7.0),
        ([(322.0, 126.0), (333.5, 121.0), (336.0, 127.0), (325.5, 133.5)], 3.0, 1.8, 13.0, 11.0, -8.0),
        ([(336.0, 129.0), (346.5, 124.0), (349.0, 130.0), (339.0, 136.0)], -9.5, 1.7, -12.0, -10.0, 10.0),
        ([(350.5, 118.0), (359.5, 113.5), (361.5, 119.5), (353.0, 124.5)], 2.0, 1.7, 11.0, 13.0, -6.0),
        ([(356.5, 101.0), (365.0, 97.5), (367.0, 103.5), (359.0, 107.0)], -8.0, 1.6, -13.0, 9.0, 8.0),

        # --- Wide outer cosmic blast shards (r = 128..156 mm) ---
        ([(234.0, 122.0), (243.0, 117.5), (245.5, 123.5), (237.0, 129.0)], -7.0, 1.7, 14.0, -11.0, 7.0),
        ([(254.0, 134.0), (264.5, 129.5), (266.5, 135.0), (257.0, 141.0)], 4.5, 1.7, -15.0, 12.0, -9.0),
        ([(266.0, 144.0), (275.5, 139.5), (277.5, 145.5), (268.5, 150.5)], -11.0, 1.6, 12.0, 15.0, 6.0),
        ([(282.0, 146.0), (292.5, 141.0), (294.5, 147.0), (285.0, 153.5)], 2.5, 1.6, -13.0, -15.0, -10.0),
        ([(298.0, 149.0), (308.0, 144.0), (310.5, 149.5), (301.0, 155.5)], -8.5, 1.6, 16.0, -10.0, 12.0),
        ([(315.0, 145.0), (324.5, 140.5), (327.0, 146.0), (318.0, 151.5)], 5.5, 1.6, -11.0, 14.0, -7.0),
        ([(332.0, 143.0), (341.0, 138.5), (343.5, 144.0), (334.5, 149.5)], -5.0, 1.5, 13.0, -13.0, 8.0),
        ([(220.0, 118.0), (228.5, 114.0), (230.5, 119.5), (222.5, 124.5)], 3.0, 1.6, -12.0, 10.0, -8.0),
    ]

    # Deterministic seeded PRNG for 130 organic, widely scattered medium/micro crystal splinters
    rng_state = 948271
    def rand() -> float:
        nonlocal rng_state
        rng_state = (rng_state * 1664525 + 1013904223) & 0xFFFFFFFF
        return rng_state / 0xFFFFFFFF

    solids = []
    for polar_pts, z_base, glass_thick, rx, ry, rz in shard_specs:
        xy = [polar_xy(r, deg) for deg, r in polar_pts]
        cx = sum(p[0] for p in xy) / len(xy)
        cy = sum(p[1] for p in xy) / len(xy)
        local_xy = [(p[0] - cx, p[1] - cy) for p in xy]

        with BuildPart() as bp:
            with BuildSketch():
                Polygon(local_xy, align=None)
            extrude(amount=glass_thick, taper=12.0)
        solids.append(bp.part.moved(Pos(cx, cy, z_base) * Rot(rx, ry, rz)))

    # Band 1: 68 crowded mid-size angular shards packed densely through the fracture arc (238..362 deg, r=60..136 mm)
    for idx in range(68):
        deg = 238.0 + rand() * 124.0
        r = 60.0 + (rand() ** 0.85) * 76.0
        length = 2.4 + rand() * 3.8
        wid = 1.0 + rand() * 1.9
        z_base = -16.5 + rand() * 25.5
        glass_thick = 1.1 + rand() * 0.9
        cx, cy = polar_xy(r, deg)
        skew = (rand() - 0.5) * wid * 0.9
        pts = [
            (0.0, length),
            (wid, -length * (0.1 + rand() * 0.35)),
            (skew, -length * (0.55 + rand() * 0.35)),
            (-wid * (0.65 + rand() * 0.45), length * (0.05 + rand() * 0.25)),
        ]
        with BuildPart() as bp:
            with BuildSketch():
                Polygon(pts, align=None)
            extrude(amount=glass_thick, taper=9.0)
        solids.append(
            bp.part.moved(
                Pos(cx, cy, z_base)
                * Rot((rand() - 0.5) * 34.0, (rand() - 0.5) * 34.0, -deg + (rand() - 0.5) * 90.0)
            )
        )

    # Band 2: 64 wide-dispersed outer cosmic splinters & micro-shards (200..22 deg, r=105..168 mm)
    for idx in range(64):
        deg = 200.0 + rand() * 182.0  # wraps cleanly from 200 deg across 360 to 22 deg
        r = 105.0 + (rand() ** 0.78) * 63.0
        length = 1.6 + rand() * 3.2
        wid = 0.65 + rand() * 1.35
        z_base = -18.0 + rand() * 27.0
        glass_thick = 0.9 + rand() * 0.7
        cx, cy = polar_xy(r, deg)
        pts = [
            (0.0, length),
            (wid, -length * 0.25),
            (-wid * 0.35, -length * 0.72),
            (-wid * 0.85, length * 0.12),
        ]
        with BuildPart() as bp:
            with BuildSketch():
                Polygon(pts, align=None)
            extrude(amount=glass_thick, taper=8.0)
        solids.append(
            bp.part.moved(
                Pos(cx, cy, z_base)
                * Rot((rand() - 0.5) * 38.0, (rand() - 0.5) * 38.0, -deg + (rand() - 0.5) * 110.0)
            )
        )

    return Compound(solids)


def build_celestial_glyph_ring():
    """Slender inner orbital track with 12 raised faceted diamond nodes framing the skeleton calibre."""
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_GLYPH_BASE)):
            Circle(R_GLYPH_OUT)
            Circle(R_GLYPH_IN, mode=Mode.SUBTRACT)
        extrude(amount=GLYPH_THICK, taper=6.0)

        r_mid = (R_GLYPH_IN + R_GLYPH_OUT) * 0.5
        with BuildSketch(Plane.XY.offset(Z_GLYPH_BASE + GLYPH_THICK)):
            for i in range(12):
                deg = i * 30.0 + 15.0
                cx, cy = polar_xy(r_mid, deg)
                with Locations(Pos(cx, cy) * Rot(0, 0, -deg)):
                    Polygon([(0, 2.5), (1.6, 0), (0, -2.5), (-1.6, 0)], align=None)
        extrude(amount=1.2, taper=16.0)

    return bp.part


def build_hand_hour():
    """Faceted 3D pierced cathedral/dauphine hour hand pointing along +Y."""
    z0 = 3.2
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            Polygon(
                [
                    (0.0, 47.0),
                    (2.5, 29.0),
                    (1.15, 9.0),
                    (1.6, -12.5),
                    (0.0, -16.5),
                    (-1.6, -12.5),
                    (-1.15, 9.0),
                    (-2.5, 29.0),
                ],
                align=None,
            )
            Polygon([(0.0, 34.5), (1.05, 29.0), (0.0, 23.2), (-1.05, 29.0)], align=None, mode=Mode.SUBTRACT)
        extrude(amount=2.2, taper=18.0)
    return bp.part


def build_hand_minute():
    """Faceted 3D horological minute needle with diamond collar & pierced tail pointing along +Y."""
    z0 = 6.0
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            Polygon(
                [
                    (0.0, 67.0),
                    (1.15, 42.0),
                    (0.9, -15.5),
                    (0.0, -19.5),
                    (-0.9, -15.5),
                    (-1.15, 42.0),
                ],
                align=None,
            )
            Polygon([(0.0, 52.5), (2.1, 49.0), (0.0, 45.5), (-2.1, 49.0)], align=None)
            Polygon([(0.0, -13.5), (2.1, -17.0), (0.0, -20.5), (-2.1, -17.0)], align=None)
            Polygon([(0.0, -15.0), (0.95, -17.0), (0.0, -19.0), (-0.95, -17.0)], align=None, mode=Mode.SUBTRACT)
        extrude(amount=1.8, taper=16.0)
    return bp.part


def build_hand_second():
    """Ultra-fine 3D sweep second hand with spear tip and diamond tail."""
    z0 = 8.6
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            with Locations((0.0, 26.5)):
                Rectangle(0.58, 89.0)
            Polygon([(0.0, 63.5), (1.3, 61.0), (0.0, 58.5), (-1.3, 61.0)], align=None)
            Polygon([(0.0, -16.0), (1.25, -18.5), (0.0, -21.0), (-1.25, -18.5)], align=None)
        extrude(amount=1.05, taper=10.0)
    return bp.part


def build_central_core():
    """Tiered machined central hub (24% sleeker) rising cleanly through hands to a chamfered bezel bowl."""
    with BuildPart() as bp:
        with Locations((0, 0, Z_INNER_WELL)):
            Cylinder(radius=3.6, height=29.6, align=(Align.CENTER, Align.CENTER, Align.MIN))

        with Locations((0, 0, 7.6)):
            Cylinder(radius=9.9, height=2.2, align=(Align.CENTER, Align.CENTER, Align.MIN))

        with Locations((0, 0, 9.4)):
            Cylinder(radius=8.8, height=3.4, align=(Align.CENTER, Align.CENTER, Align.MIN))

        top_rim = bp.edges().filter_by(lambda e: abs(e.center().Z - 12.8) < 0.2 and e.radius > 7.6)
        chamfer(top_rim, length=0.8)

        with Locations((0, 0, 11.2)):
            Cylinder(radius=7.2, height=2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return bp.part


def build_core_compass_star():
    """Sculpted 3D faceted 8-point Polaris compass star seated inside the recessed central hub bowl."""
    z0 = 11.35
    with BuildPart() as bp:
        # Subtle inner chapter ring inside the 7.2mm hub bowl
        with BuildSketch(Plane.XY.offset(z0)):
            Circle(6.85)
            Circle(6.15, mode=Mode.SUBTRACT)
        extrude(amount=0.85, taper=10.0)

        # Secondary diagonal 4-point faceted compass rays (45 deg)
        diag_pts = []
        for i in range(8):
            ang = math.radians(i * 45.0 + 45.0)
            r = 4.65 if i % 2 == 0 else 1.45
            diag_pts.append((r * math.cos(ang), r * math.sin(ang)))
        with BuildSketch(Plane.XY.offset(z0)):
            Polygon(diag_pts, align=None)
        extrude(amount=1.2, taper=20.0)

        # Primary cardinal 4-point sculpted Polaris star rising proud with sharp faceted bevel ridges
        card_pts = []
        for i in range(8):
            ang = math.radians(i * 45.0)
            r = 6.55 if i % 2 == 0 else 1.85
            card_pts.append((r * math.cos(ang), r * math.sin(ang)))
        with BuildSketch(Plane.XY.offset(z0 + 0.15)):
            Polygon(card_pts, align=None)
        extrude(amount=1.65, taper=24.0)

        # Central machined jewel chaton bezel collar
        with BuildSketch(Plane.XY.offset(z0 + 0.8)):
            Circle(2.15)
            Circle(1.35, mode=Mode.SUBTRACT)
        extrude(amount=1.1, taper=12.0)

    return bp.part


def build_core_compass_jewel():
    """3D faceted octagonal amethyst-crystal pinion cap jewel centered inside the Polaris compass star."""
    z0 = 12.1
    pts = [(1.55 * math.cos(math.radians(i * 45.0 + 22.5)), 1.55 * math.sin(math.radians(i * 45.0 + 22.5))) for i in range(8)]
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            Polygon(pts, align=None)
        extrude(amount=1.35, taper=26.0)
    return bp.part


def shape_to_trimesh(shape, tolerance: float = 0.09, angular_tolerance: float = 0.14) -> trimesh.Trimesh:
    """Tessellates a Build123d Shape/Compound cleanly into a single trimesh.Trimesh."""
    verts_all = []
    faces_all = []
    vert_offset = 0

    solids = list(shape.solids()) if hasattr(shape, "solids") else [shape]
    for solid in solids:
        raw_verts, raw_tris = solid.tessellate(tolerance=tolerance, angular_tolerance=angular_tolerance)
        if not raw_verts or not raw_tris:
            continue
        arr_v = np.array([(v.X, v.Y, v.Z) for v in raw_verts], dtype=np.float64)
        arr_f = np.array(raw_tris, dtype=np.int64) + vert_offset
        verts_all.append(arr_v)
        faces_all.append(arr_f)
        vert_offset += len(arr_v)

    mesh = trimesh.Trimesh(
        vertices=np.vstack(verts_all),
        faces=np.vstack(faces_all),
        process=True,
    )
    # Normalize scale: 100 mm -> 1.0 world unit
    mesh.apply_scale(0.01)
    return mesh


def build_and_export(out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    glb_path = out_dir / "astraeum_clock.glb"

    print("Building parametric B-Rep luxury horological parts + skeleton tourbillon calibre (v3)...")
    # Outer watch & celestial astrolabe chassis
    case_part = build_cylinder_case()
    halo_part = build_outer_halo()
    vernier_part = build_vernier_ring()
    dial_main, dial_upper_left, inlay_main, inlay_upper_left = build_dial_cartouches()
    shards_part = build_crystal_shards()
    glyph_part = build_celestial_glyph_ring()
    hand_hour = build_hand_hour()
    hand_minute = build_hand_minute()
    hand_second = build_hand_second()
    core_part = build_central_core()
    core_compass_star = build_core_compass_star()
    core_compass_jewel = build_core_compass_jewel()

    # Skeletonized Tourbillon Calibre (ASTRAEUM Cal. 01)
    mech_mainplate = build_skeleton_mainplate()
    mech_bridges_upper = build_upper_skeleton_bridges()
    mech_rubies = build_ruby_jewels()
    mech_screws = build_micro_screws()

    # Individually pivoted meshing gears (each built at local (0,0,0), placed via node transform!)
    gear_center_gold = build_spoked_gear(teeth=36, pitch_r=18.0, thickness=2.3, spokes=5, rim_width=2.6, hub_r=5.2, bore_r=2.2)
    gear_barrel_silver = build_spoked_gear(teeth=37, pitch_r=18.5, thickness=3.4, spokes=0, rim_width=2.8, hub_r=5.8, bore_r=2.4, solid_web=True, pierced_holes=6)
    gear_third_gold = build_spoked_gear(teeth=29, pitch_r=14.5, thickness=2.1, spokes=5, rim_width=2.2, hub_r=4.2, bore_r=1.8)
    gear_fourth_silver = build_spoked_gear(teeth=23, pitch_r=11.5, thickness=2.0, spokes=5, rim_width=2.0, hub_r=3.6, bore_r=1.6)
    gear_aux_gold = build_spoked_gear(teeth=31, pitch_r=15.5, thickness=2.2, spokes=6, rim_width=2.2, hub_r=4.4, bore_r=1.8)
    gear_sub_silver = build_spoked_gear(teeth=22, pitch_r=11.0, thickness=2.0, spokes=5, rim_width=1.9, hub_r=3.5, bore_r=1.5)

    # Upper meshing center train (bright silver center wheel + gold & silver idlers)
    gear_upper_center_silver = build_spoked_gear(teeth=30, pitch_r=13.5, thickness=2.1, spokes=0, rim_width=2.2, hub_r=5.2, bore_r=2.4, solid_web=True, pierced_holes=5)
    gear_upper_idler_gold = build_spoked_gear(teeth=22, pitch_r=9.75, thickness=1.9, spokes=5, rim_width=1.7, hub_r=3.2, bore_r=1.4)
    gear_upper_idler_silver = build_spoked_gear(teeth=22, pitch_r=9.75, thickness=1.9, spokes=5, rim_width=1.7, hub_r=3.2, bore_r=1.4)

    # 6 o'clock Flying Tourbillon, Oscillating Balance Wheel & Escape Wheel
    mech_balance_wheel = build_balance_wheel(radius=15.8, thickness=2.0)
    mech_escape_wheel = build_escape_wheel(teeth=15, pitch_r=8.8, thickness=1.6)
    mech_tourbillon_cage = build_tourbillon_cage(radius=17.4, thickness=1.65)

    # (node_name, shape, tol, rgba, translation_mm)
    named_parts = [
        ("cylinder_case", case_part, 0.08, [33, 27, 53, 255], (0, 0, 0)),
        ("ring_outer_halo", halo_part, 0.08, [169, 149, 216, 255], (0, 0, 0)),
        ("ring_vernier", vernier_part, 0.10, [201, 184, 239, 255], (0, 0, 0)),
        ("dial_intact_main", dial_main, 0.10, [74, 61, 118, 255], (0, 0, 0)),
        ("dial_intact_upper_left", dial_upper_left, 0.10, [74, 61, 118, 255], (0, 0, 0)),
        ("dial_inlay_main", inlay_main, 0.08, [231, 226, 242, 255], (0, 0, 0)),
        ("dial_inlay_upper_left", inlay_upper_left, 0.08, [231, 226, 242, 255], (0, 0, 0)),
        ("crystal_shards", shards_part, 0.12, [185, 168, 230, 255], (0, 0, 0)),
        ("ring_celestial_glyphs", glyph_part, 0.10, [169, 149, 216, 255], (0, 0, 0)),
        ("hand_hour", hand_hour, 0.10, [231, 226, 242, 255], (0, 0, 0)),
        ("hand_minute", hand_minute, 0.10, [240, 237, 247, 255], (0, 0, 0)),
        ("hand_second", hand_second, 0.10, [201, 184, 239, 255], (0, 0, 0)),
        ("central_core", core_part, 0.08, [231, 226, 242, 255], (0, 0, 0)),
        ("core_compass_star", core_compass_star, 0.07, [238, 234, 248, 255], (0, 0, 0)),
        ("core_compass_jewel", core_compass_jewel, 0.07, [200, 118, 245, 255], (0, 0, 0)),
        # Skeleton movement static structures
        ("mech_mainplate", mech_mainplate, 0.12, [68, 60, 96, 255], (0, 0, 0)),
        ("mech_bridges_upper", mech_bridges_upper, 0.11, [205, 198, 226, 255], (0, 0, 0)),
        ("mech_rubies", mech_rubies, 0.10, [224, 58, 150, 255], (0, 0, 0)),
        ("mech_screws", mech_screws, 0.11, [225, 222, 238, 255], (0, 0, 0)),
        # Individually pivoted animated gear train
        ("gear_center_gold", gear_center_gold, 0.14, [218, 182, 114, 255], (0.0, 0.0, -13.2)),
        ("gear_barrel_silver", gear_barrel_silver, 0.14, [206, 204, 220, 255], (-23.5, 28.0, -14.2)),
        ("gear_third_gold", gear_third_gold, 0.14, [218, 182, 114, 255], (24.15, 21.75, -13.0)),
        ("gear_fourth_silver", gear_fourth_silver, 0.14, [210, 208, 224, 255], (34.5, -2.1, -12.8)),
        ("gear_aux_gold", gear_aux_gold, 0.14, [218, 182, 114, 255], (-28.4, -17.75, -13.1)),
        ("gear_sub_silver", gear_sub_silver, 0.14, [210, 208, 224, 255], (-43.65, 3.95, -12.8)),
        ("gear_upper_center_silver", gear_upper_center_silver, 0.13, [228, 226, 238, 255], (0.0, 0.0, -8.8)),
        ("gear_upper_idler_gold", gear_upper_idler_gold, 0.14, [218, 182, 114, 255], (21.6, 8.6, -8.7)),
        ("gear_upper_idler_silver", gear_upper_idler_silver, 0.14, [218, 216, 232, 255], (-19.8, 12.2, -8.7)),
        # 6 o'clock open-heart Tourbillon & Balance assembly
        ("mech_balance_wheel", mech_balance_wheel, 0.12, [226, 192, 124, 255], (0.0, -32.5, -11.6)),
        ("mech_escape_wheel", mech_escape_wheel, 0.12, [218, 182, 114, 255], (17.2, -29.5, -13.4)),
        ("mech_tourbillon_cage", mech_tourbillon_cage, 0.11, [224, 220, 238, 255], (0.0, -32.5, -7.2)),
    ]

    scene = trimesh.Scene()
    total_tris = 0
    for name, shape, tol, rgba, (tx, ty, tz) in named_parts:
        mesh = shape_to_trimesh(shape, tolerance=tol)
        mesh.visual = trimesh.visual.ColorVisuals(mesh=mesh, face_colors=rgba)
        tf = trimesh.transformations.translation_matrix([tx * 0.01, ty * 0.01, tz * 0.01])
        scene.add_geometry(mesh, node_name=name, geom_name=name, transform=tf)
        total_tris += len(mesh.faces)
        print(f"  {name:26s} -> {len(mesh.faces):6d} tris, watertight={mesh.is_watertight}")

    scene.export(str(glb_path))
    size_kb = glb_path.stat().st_size / 1024.0
    print(f"Exported {glb_path} ({size_kb:.1f} KB, {total_tris} total triangles)")
    return glb_path


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent
    build_and_export(repo_root / "public" / "assets" / "models")
