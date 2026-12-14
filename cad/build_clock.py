"""
ASTRAEUM — Parametric 3D Luxury Horological Astrolabe CAD Generator v2 (Build123d + trimesh)

Upgraded photorealistic watchmaking geometry:
- 96 fine precision coin-edge flutes around a multi-tiered chamfered cylindrical case
- 3-tier recessed astronomical chamber with crisp horizontal ledges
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
R_INNER_WELL = 55.0        # Subtle secondary recessed inner well
Z_INNER_WELL = -19.2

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

R_GLYPH_IN = 58.2
R_GLYPH_OUT = 63.8
Z_GLYPH_BASE = -12.8
GLYPH_THICK = 2.0


def polar_xy(r: float, clock_deg: float) -> tuple[float, float]:
    """Clock angle (0 = +Y / 12 o'clock, increasing clockwise) -> Cartesian (x, y)."""
    rad = math.radians(90.0 - clock_deg)
    return (r * math.cos(rad), r * math.sin(rad))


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

        # Tier 3: Subtle recessed inner star well (r = 55.0, z = -19.2)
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


def make_sector_cartouche(center_deg: float, span_deg: float = 27.4, r_in: float = R_DIAL_IN, r_out: float = R_DIAL_OUT):
    """Creates a crisp beveled smoked-amethyst crystal cartouche solid."""
    half = span_deg * 0.5
    a0 = center_deg - half
    a1 = center_deg + half
    n_arc = 14

    outer_pts = [polar_xy(r_out, a0 + (a1 - a0) * (i / n_arc)) for i in range(n_arc + 1)]
    inner_pts = [polar_xy(r_in, a1 - (a1 - a0) * (i / n_arc)) for i in range(n_arc + 1)]
    poly_pts = outer_pts + inner_pts

    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_DIAL_BASE)):
            Polygon(poly_pts, align=None)
        extrude(amount=DIAL_THICK, taper=7.5)
    return bp.part


def build_dial_cartouches():
    """Returns (intact_main [XII, I..VIII], intact_upper_left [IX, X, XI])."""
    main_solids = []
    upper_left_solids = []
    for idx in range(12):
        solid = make_sector_cartouche(idx * 30.0)
        if idx in (9, 10, 11):
            upper_left_solids.append(solid)
        else:
            main_solids.append(solid)
    return Compound(main_solids), Compound(upper_left_solids)


def build_crystal_shards():
    """Lush, widely dispersed, razor-thin 3D beveled shattered crystal glass plates & splinters."""
    # Each entry: (polar_pts [(clock_deg, r)], z_base, glass_thick, rot_x, rot_y, rot_z)
    shard_specs = [
        # --- Lower-left snapped rim off VIII (246..280 deg) ---
        ([(255.2, 71.5), (261.8, 72.5), (259.2, 80.5), (263.5, 88.0), (255.0, 87.5)], -2.5, 2.8, 2.0, -3.0, 0.0),
        ([(248.5, 92.5), (255.5, 89.5), (257.5, 97.0), (250.0, 100.5)], -9.0, 2.0, 8.0, -9.0, 4.0),
        ([(266.0, 88.0), (276.5, 85.0), (281.0, 96.5), (271.5, 102.5), (264.5, 95.5)], 1.5, 2.6, -7.0, -11.0, 5.0),
        ([(263.0, 72.0), (271.0, 71.0), (272.5, 79.0), (265.0, 82.0)], -14.5, 2.1, -6.0, 10.0, -3.0),
        ([(269.0, 58.0), (279.0, 64.0), (274.5, 68.5), (267.5, 63.0)], -10.5, 1.8, 9.0, -8.0, -6.0),
        ([(274.5, 109.5), (288.5, 104.5), (291.0, 108.0), (278.5, 120.5)], -7.0, 2.0, 13.0, 10.0, -8.0),
        ([(260.0, 106.0), (268.0, 103.0), (270.0, 109.5), (262.0, 113.5)], 4.5, 1.9, -12.0, -8.0, 9.0),

        # --- Mid-fracture floating cluster across cosmic void (280..295 deg) ---
        ([(286.5, 74.5), (292.5, 71.5), (293.0, 78.5)], -15.5, 1.8, -11.0, 14.0, 7.0),
        ([(281.5, 83.5), (288.5, 81.5), (290.0, 89.5), (283.5, 92.0)], 5.5, 2.2, 10.0, -12.0, -5.0),
        ([(283.0, 57.5), (290.5, 55.5), (291.5, 62.5), (285.0, 64.0)], -5.5, 1.7, -9.0, 8.0, 11.0),
        ([(286.0, 117.5), (295.0, 113.0), (297.5, 118.5), (289.0, 124.5)], -12.0, 2.0, 14.0, 9.0, -10.0),

        # --- Upper-left X shatter zone (294..322 deg) ---
        ([(298.0, 81.5), (308.5, 78.5), (312.5, 86.5), (301.5, 91.5)], -16.5, 2.3, 8.0, 12.0, -5.0),
        ([(295.0, 66.5), (306.5, 63.5), (310.5, 70.5), (304.5, 75.5), (309.5, 80.5), (298.5, 82.0), (292.5, 74.5)], 3.0, 2.8, -8.0, -9.0, 6.0),
        ([(296.0, 108.0), (312.5, 101.5), (316.5, 105.0), (303.5, 117.5), (294.5, 122.5)], -4.5, 2.2, 12.0, -14.0, -7.0),
        ([(302.5, 93.5), (311.5, 90.0), (314.0, 97.0), (305.0, 100.5)], 6.5, 2.0, -10.0, -13.0, 8.0),
        ([(312.0, 56.5), (319.5, 60.5), (311.5, 65.0), (309.0, 60.5)], 8.0, 1.7, -14.0, 11.0, 10.0),
        ([(315.5, 91.5), (324.5, 88.5), (328.0, 96.0), (319.0, 98.5)], -11.0, 2.1, 9.0, 11.0, -6.0),
        ([(310.0, 116.0), (320.0, 112.0), (322.5, 118.0), (313.5, 123.5)], -2.0, 2.0, -13.0, 10.0, -9.0),

        # --- Upper XI shatter tail (323..353 deg) ---
        ([(324.5, 70.5), (336.0, 69.0), (338.5, 76.5), (331.5, 82.5), (323.0, 78.5)], 2.2, 2.6, -6.0, -8.0, 3.0),
        ([(328.0, 102.5), (341.0, 97.5), (344.5, 100.5), (332.0, 112.5)], -6.5, 1.9, 11.0, -10.0, -5.0),
        ([(323.5, 83.5), (331.0, 81.5), (333.0, 89.0), (325.5, 90.5)], -15.0, 2.0, 7.0, 13.0, 5.0),
        ([(342.0, 71.5), (347.0, 71.0), (347.6, 80.5), (344.0, 77.5)], -2.5, 2.7, 2.0, -2.0, 0.0),
        ([(339.5, 111.5), (348.5, 107.5), (349.5, 112.5), (342.5, 116.0)], -12.5, 1.8, -10.0, 13.0, 6.0),
        ([(345.5, 89.5), (353.0, 87.0), (354.5, 93.0), (348.0, 95.5)], 4.8, 1.8, 9.0, -11.0, -4.0),
    ]

    splinter_specs = [
        (241, 91, 3.2, 0.9, -6.0, 1.3),
        (245, 104, 3.8, 1.0, -12.0, 1.5),
        (248, 82, 2.5, 0.8, 4.0, 1.2),
        (252, 116, 3.0, 0.9, 2.0, 1.3),
        (256, 65, 2.8, 0.8, -8.5, 1.2),
        (259, 98, 2.4, 0.85, 7.5, 1.2),
        (262, 60, 3.1, 0.85, -5.5, 1.3),
        (265, 122, 4.2, 0.95, -14.0, 1.5),
        (269, 108, 2.6, 0.8, 6.0, 1.2),
        (272, 74, 2.3, 0.75, -15.5, 1.1),
        (275, 91, 3.0, 0.85, 8.5, 1.3),
        (278, 126, 3.4, 0.9, -9.5, 1.4),
        (279, 63, 2.6, 0.8, -3.0, 1.2),
        (282, 101, 3.4, 0.9, -11.5, 1.4),
        (285, 69, 2.2, 0.75, 5.0, 1.1),
        (287, 114, 2.9, 0.95, 3.5, 1.3),
        (290, 96, 2.5, 0.8, -16.0, 1.2),
        (292, 61, 3.2, 0.85, -3.5, 1.3),
        (293, 128, 4.4, 1.0, -12.5, 1.5),
        (296, 86, 2.6, 0.85, 9.5, 1.2),
        (299, 103, 3.1, 0.85, -7.5, 1.3),
        (301, 56, 2.4, 0.75, 2.5, 1.2),
        (304, 94, 2.7, 0.85, 9.0, 1.2),
        (306, 126, 3.6, 0.9, -14.5, 1.4),
        (309, 73, 2.3, 0.8, -13.0, 1.1),
        (312, 109, 3.3, 0.9, 4.5, 1.3),
        (315, 66, 2.6, 0.8, -5.0, 1.2),
        (317, 125, 3.5, 0.9, -11.0, 1.4),
        (320, 78, 2.9, 0.85, 6.0, 1.2),
        (322, 104, 2.5, 0.8, -16.5, 1.2),
        (325, 121, 3.8, 0.95, -8.5, 1.4),
        (327, 62, 2.4, 0.75, 3.0, 1.2),
        (330, 93, 2.8, 0.85, 8.0, 1.2),
        (333, 88, 2.5, 0.75, -14.5, 1.2),
        (335, 126, 3.2, 0.9, 1.5, 1.3),
        (338, 106, 2.6, 0.8, -6.5, 1.2),
        (341, 84, 2.3, 0.75, 7.0, 1.1),
        (344, 120, 3.1, 0.85, -12.0, 1.3),
        (348, 96, 2.6, 0.8, -6.5, 1.2),
        (353, 109, 3.0, 0.85, -11.0, 1.2),
        (357, 98, 2.4, 0.75, 2.5, 1.1),
        (202, 118, 4.2, 1.3, -12.0, 1.5),
        (212, 126, 3.4, 1.1, -5.0, 1.4),
        (221, 113, 3.8, 1.1, 3.0, 1.4),
        (230, 124, 2.9, 0.95, -15.0, 1.3),
        (237, 111, 3.1, 0.95, 1.5, 1.3),
    ]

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

    for idx, (deg, r, length, wid, z_base, glass_thick) in enumerate(splinter_specs):
        cx, cy = polar_xy(r, deg)
        pts = [(0.0, length), (wid, -length * 0.2), (-wid * 0.3, -length * 0.7), (-wid * 0.85, length * 0.08)]
        with BuildPart() as bp:
            with BuildSketch():
                Polygon(pts, align=None)
            extrude(amount=glass_thick, taper=9.0)
        solids.append(
            bp.part.moved(Pos(cx, cy, z_base) * Rot((idx * 17) % 24 - 12, (idx * 23) % 24 - 12, -deg + (idx * 19) % 40))
        )

    return Compound(solids)


def build_celestial_glyph_ring():
    """Slender inner orbital track with 12 raised faceted diamond nodes deep inside the chamber."""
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
                    Polygon([(0, 2.6), (1.7, 0), (0, -2.6), (-1.7, 0)], align=None)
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
        extrude(amount=2.2, taper=18.0)  # Steep dauphine-style faceted ridge catching dual specular tones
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
    """Tiered machined central tourbillon hub rising cleanly through hands to chamfered bezel cap."""
    with BuildPart() as bp:
        # Central mechanical spindle anchoring hands to recessed well floor
        with Locations((0, 0, Z_INNER_WELL)):
            Cylinder(radius=4.6, height=29.0, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # Lower hub skirt
        with Locations((0, 0, 7.6)):
            Cylinder(radius=13.4, height=2.2, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # Raised chamfered central bezel ring (flat recessed top at z = +12.6, no protruding pin)
        with Locations((0, 0, 9.4)):
            Cylinder(radius=12.0, height=3.4, align=(Align.CENTER, Align.CENTER, Align.MIN))

        top_rim = bp.edges().filter_by(lambda e: abs(e.center().Z - 12.8) < 0.2 and e.radius > 10.5)
        chamfer(top_rim, length=1.0)

        # Clean recessed dial bowl for the observatory eye aperture emblem
        with Locations((0, 0, 11.4)):
            Cylinder(radius=9.8, height=2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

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

    print("Building parametric B-Rep luxury horological parts (v2)...")
    case_part = build_cylinder_case()
    halo_part = build_outer_halo()
    vernier_part = build_vernier_ring()
    dial_main, dial_upper_left = build_dial_cartouches()
    shards_part = build_crystal_shards()
    glyph_part = build_celestial_glyph_ring()
    hand_hour = build_hand_hour()
    hand_minute = build_hand_minute()
    hand_second = build_hand_second()
    core_part = build_central_core()

    named_parts = [
        ("cylinder_case", case_part, 0.08, [33, 27, 53, 255]),
        ("ring_outer_halo", halo_part, 0.08, [169, 149, 216, 255]),
        ("ring_vernier", vernier_part, 0.10, [201, 184, 239, 255]),
        ("dial_intact_main", dial_main, 0.10, [74, 61, 118, 255]),
        ("dial_intact_upper_left", dial_upper_left, 0.10, [74, 61, 118, 255]),
        ("crystal_shards", shards_part, 0.12, [185, 168, 230, 255]),
        ("ring_celestial_glyphs", glyph_part, 0.10, [169, 149, 216, 255]),
        ("hand_hour", hand_hour, 0.10, [231, 226, 242, 255]),
        ("hand_minute", hand_minute, 0.10, [240, 237, 247, 255]),
        ("hand_second", hand_second, 0.10, [201, 184, 239, 255]),
        ("central_core", core_part, 0.08, [231, 226, 242, 255]),
    ]

    scene = trimesh.Scene()
    total_tris = 0
    for name, shape, tol, rgba in named_parts:
        mesh = shape_to_trimesh(shape, tolerance=tol)
        mesh.visual = trimesh.visual.ColorVisuals(mesh=mesh, face_colors=rgba)
        scene.add_geometry(mesh, node_name=name, geom_name=name)
        total_tris += len(mesh.faces)
        print(f"  {name:24s} -> {len(mesh.faces):6d} tris, watertight={mesh.is_watertight}")

    scene.export(str(glb_path))
    size_kb = glb_path.stat().st_size / 1024.0
    print(f"Exported {glb_path} ({size_kb:.1f} KB, {total_tris} total triangles)")
    return glb_path


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent
    build_and_export(repo_root / "public" / "assets" / "models")
