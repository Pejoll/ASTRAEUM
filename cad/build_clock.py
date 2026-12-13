"""
ASTRAEUM — Parametric 3D Cylindrical Astrolabe CAD Generator (Build123d + trimesh)

Generates precision B-Rep horological solids (fluted cylindrical watch-case drum,
recessed chamber, beveled Roman crystal cartouches, irregular 3D shattered crystal shards,
machined vernier ring, pierced Gothic lancet rete, horological hands, and domed core hub)
and exports a multi-node offline `.glb` for Three.js + optional `.step` archive.

Coordinate convention:
- Units: mm (100 mm outer barrel radius -> scaled cleanly to world units in Three.js)
- Front dial faces +Z, 12 o'clock (XII) points along +Y, 3 o'clock (III) along +X.
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
import trimesh
from build123d import (
    Align,
    Axis,
    BuildLine,
    BuildPart,
    BuildSketch,
    CenterArc,
    Circle,
    Compound,
    Cylinder,
    Line,
    Locations,
    Mode,
    Plane,
    PolarLocations,
    Polygon,
    Polyline,
    Pos,
    RadiusArc,
    Rectangle,
    Rot,
    chamfer,
    extrude,
    make_face,
)

# ---------------------------------------------------------------------------
# Named Parametric Structural Dimensions (mm)
# ---------------------------------------------------------------------------
R_CASE_OUTER = 100.0       # Outer radius of machined cylindrical watch-case barrel
CASE_DEPTH = 26.0          # Total barrel depth (z = -24.0 to +2.0)
Z_CASE_BACK = -24.0
Z_CASE_FRONT = 2.0
FLUTE_COUNT = 72           # Longitudinal machined watch-case coin-edge flutes
FLUTE_RADIUS = 1.65

R_LEDGE_OUTER = 89.2       # Inner rim of front bezel / outer rim of crystal dial seat
Z_LEDGE_FLOOR = -6.5       # Shelf supporting the faceted crystal Roman dial
R_CHAMBER = 69.2           # Deep recessed astronomical chamber inner wall
Z_CHAMBER_FLOOR = -18.5    # Deep chamber floor

R_HALO_IN = 109.5
R_HALO_OUT = 113.2
Z_HALO_BACK = -11.5
HALO_THICK = 4.2

R_VERNIER_IN = 90.2
R_VERNIER_OUT = 98.4
Z_VERNIER_BASE = 1.6
VERNIER_THICK = 2.4

R_DIAL_IN = 71.2
R_DIAL_OUT = 88.2
Z_DIAL_BASE = -6.2
DIAL_THICK = 8.4           # Proud beveled crystal blocks seated on shelf up to z = +2.2

R_GLYPH_IN = 58.0
R_GLYPH_OUT = 65.5
Z_GLYPH_BASE = -13.5
GLYPH_THICK = 2.4

R_RETE_VALLEY = 24.0
R_RETE_TIP = 54.5
Z_RETE_BASE = -9.6
RETE_THICK = 2.6


def polar_xy(r: float, clock_deg: float) -> tuple[float, float]:
    """Clock angle (0 = +Y / 12 o'clock, increasing clockwise) -> Cartesian (x, y)."""
    rad = math.radians(90.0 - clock_deg)
    return (r * math.cos(rad), r * math.sin(rad))


def build_cylinder_case():
    """Machined 3D cylindrical watch-case drum with 72 exterior flutes, chamfers, and stepped recessed chamber."""
    with BuildPart() as bp:
        # Main solid cylindrical barrel from Z_CASE_BACK to Z_CASE_FRONT
        with Locations((0, 0, Z_CASE_BACK)):
            Cylinder(
                radius=R_CASE_OUTER,
                height=CASE_DEPTH,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )

        # Crisp front & rear outer rim chamfers
        top_edge = bp.edges().filter_by(lambda e: abs(e.center().Z - Z_CASE_FRONT) < 0.2 and e.radius > 95.0)
        bot_edge = bp.edges().filter_by(lambda e: abs(e.center().Z - Z_CASE_BACK) < 0.2 and e.radius > 95.0)
        chamfer(top_edge, length=2.0)
        chamfer(bot_edge, length=2.2)

        # Recessed crystal dial shelf (r = 89.2, z = -6.5 .. +3)
        with Locations((0, 0, Z_LEDGE_FLOOR)):
            Cylinder(
                radius=R_LEDGE_OUTER,
                height=CASE_DEPTH,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # Deep astronomical inner chamber (r = 69.2, z = -18.5 .. +3)
        with Locations((0, 0, Z_CHAMBER_FLOOR)):
            Cylinder(
                radius=R_CHAMBER,
                height=CASE_DEPTH,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # 72 machined longitudinal coin-edge flutes carved around the exterior barrel
        flute_h = CASE_DEPTH - 5.2
        with Locations((0, 0, Z_CASE_BACK + 2.6)):
            with PolarLocations(radius=R_CASE_OUTER + 0.35, count=FLUTE_COUNT):
                Cylinder(
                    radius=FLUTE_RADIUS,
                    height=flute_h,
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )

    return bp.part


def build_outer_halo():
    """Floating beveled outer orbital ring with 4 sculpted cardinal diamond lugs."""
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_HALO_BACK)):
            Circle(R_HALO_OUT)
            Circle(R_HALO_IN, mode=Mode.SUBTRACT)
            # 4 cardinal diamond lugs protruding cleanly at 0, 90, 180, 270 deg
            for deg in (0, 90, 180, 270):
                p_out = polar_xy(R_HALO_OUT + 5.2, deg)
                p_in = polar_xy(R_HALO_IN - 2.4, deg)
                p_l = polar_xy((R_HALO_IN + R_HALO_OUT) * 0.5, deg - 2.2)
                p_r = polar_xy((R_HALO_IN + R_HALO_OUT) * 0.5, deg + 2.2)
                Polygon([p_out, p_r, p_in, p_l], align=None)
        extrude(amount=HALO_THICK)

    return bp.part


def build_vernier_ring():
    """Machined front vernier bezel ring with 60 raised 3D radial tick bars."""
    with BuildPart() as bp:
        # Base annular bezel
        with BuildSketch(Plane.XY.offset(Z_VERNIER_BASE)):
            Circle(R_VERNIER_OUT)
            Circle(R_VERNIER_IN, mode=Mode.SUBTRACT)
        extrude(amount=VERNIER_THICK)

        # 60 physically raised tick ridges (12 major hour bars + 48 minute ticks)
        with BuildSketch(Plane.XY.offset(Z_VERNIER_BASE + VERNIER_THICK)):
            for i in range(60):
                deg = i * 6.0
                is_major = i % 5 == 0
                r_in = R_VERNIER_IN + (0.6 if is_major else 2.6)
                r_out = R_VERNIER_OUT - 0.6
                half_w = 0.72 if is_major else 0.36
                cx, cy = polar_xy((r_in + r_out) * 0.5, deg)
                with Locations(Pos(cx, cy) * Rot(0, 0, -deg)):
                    Rectangle(half_w * 2.0, r_out - r_in)
        extrude(amount=1.25)

    return bp.part


def make_sector_cartouche(center_deg: float, span_deg: float = 27.2, r_in: float = R_DIAL_IN, r_out: float = R_DIAL_OUT):
    """Creates a single beveled trapezoidal 3D crystal cartouche solid."""
    half = span_deg * 0.5
    a0 = center_deg - half
    a1 = center_deg + half
    n_arc = 10

    outer_pts = [polar_xy(r_out, a0 + (a1 - a0) * (i / n_arc)) for i in range(n_arc + 1)]
    inner_pts = [polar_xy(r_in, a1 - (a1 - a0) * (i / n_arc)) for i in range(n_arc + 1)]
    poly_pts = outer_pts + inner_pts

    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_DIAL_BASE)):
            Polygon(poly_pts, align=None)
        extrude(amount=DIAL_THICK, taper=6.5)  # Subtle pyramidal crystal facet bevel toward front face

    return bp.part


def build_dial_cartouches():
    """Returns (intact_main_compound [XII, I..VIII], intact_upper_left_compound [IX, X, XI])."""
    main_solids = []
    upper_left_solids = []
    for idx in range(12):
        deg = idx * 30.0
        solid = make_sector_cartouche(deg)
        if idx in (9, 10, 11):  # IX, X, XI (fracture arc)
            upper_left_solids.append(solid)
        else:
            main_solids.append(solid)
    return Compound(main_solids), Compound(upper_left_solids)


def build_crystal_shards():
    """Irregular, jagged 3D beveled amethyst-crystal shards shattered out of IX-XI across the cylinder depth."""
    # Each entry: (polar_pts [(clock_deg, r)], z_base, thickness, rot_x, rot_y, rot_z)
    shard_specs = [
        # Cluster 1 (255..278 deg): snapped jagged edge off VIII
        ([(256, 71), (264, 72), (260.5, 78), (269, 82), (261.5, 89), (255.2, 88), (257.5, 80)], -5.0, 7.6, 2.0, -3.0, 0.0),
        ([(262, 74), (274, 73), (278, 81), (267, 86), (260, 80)], -14.5, 5.2, -5.0, 7.0, 2.0),
        ([(266.5, 73), (279.5, 78), (274.5, 80.5), (268.5, 76)], -3.0, 4.2, 8.0, -6.0, -4.0),
        ([(267.5, 82), (279.5, 80), (285, 89), (273, 93.5), (265, 89)], -1.5, 6.8, -4.0, -9.0, 3.0),
        ([(277, 95), (293, 91), (296, 93), (282, 98.5)], -9.0, 4.4, 11.0, 8.0, -5.0),
        # Dark shatter void chip
        ([(286.5, 70), (293, 67), (293.5, 72.5)], -15.0, 4.0, -9.0, 12.0, 6.0),
        # Cluster 2 (295..320 deg): dramatic shattered X dispersion
        ([(299, 79), (312, 76), (317, 85), (304, 89), (296, 84)], -16.0, 5.6, 6.0, 9.0, -3.0),
        ([(295.5, 73.5), (309, 71), (313.5, 76), (306.5, 79), (315.5, 83.5), (303.5, 86), (293.5, 81)], -1.0, 7.8, -6.0, -8.0, 4.0),
        ([(298.5, 93), (316.5, 88.5), (321.5, 90.5), (306.5, 97.5), (297, 100.5)], -6.5, 5.0, 10.0, -11.0, -6.0),
        ([(308.5, 64), (316.5, 67.5), (307, 70.5), (304.5, 67)], 2.0, 4.2, -12.0, 9.0, 8.0),
        ([(314.5, 85), (324, 82.5), (328.5, 87.5), (319, 89)], -11.5, 4.8, 7.0, 10.0, -4.0),
        # Cluster 3 (322..347 deg): snapped XI tapering back to XII
        ([(322.5, 72), (336.5, 70.5), (339.5, 76), (332, 81.5), (321, 78.5), (326.5, 75)], -2.5, 7.2, -5.0, -6.0, 2.0),
        ([(328.5, 85), (340.5, 82), (344, 84), (331.5, 89)], -8.0, 4.4, 9.0, -8.0, -3.0),
        ([(340.5, 71), (346.5, 70.5), (347.2, 79), (343, 76)], -4.5, 7.0, 2.0, -2.0, 0.0),
        ([(336, 91), (344.5, 89), (345.5, 92.5), (339, 94)], -13.0, 4.2, -8.0, 11.0, 5.0),
    ]

    # Sharp flying 3D needle splinters
    splinter_specs = [
        (251, 92, 3.0, 0.9, -10.0, 3.2),
        (264, 66.5, 2.5, 0.8, -5.0, 2.8),
        (271, 100.5, 3.5, 0.85, -14.0, 3.0),
        (284, 85, 2.2, 0.75, -8.0, 2.6),
        (289, 77.5, 2.8, 0.8, 1.5, 2.8),
        (295, 104.5, 3.6, 0.9, -11.0, 3.0),
        (307, 102, 2.3, 0.85, 3.0, 2.6),
        (313, 95.5, 3.3, 0.8, -13.0, 2.9),
        (321, 103, 2.4, 0.85, -7.0, 2.7),
        (333, 98, 2.7, 0.8, -15.0, 2.8),
        (342, 95.5, 2.0, 0.8, 2.5, 2.4),
    ]

    solids = []
    for polar_pts, z_base, thick, rx, ry, rz in shard_specs:
        xy = [polar_xy(r, deg) for deg, r in polar_pts]
        cx = sum(p[0] for p in xy) / len(xy)
        cy = sum(p[1] for p in xy) / len(xy)
        local_xy = [(p[0] - cx, p[1] - cy) for p in xy]

        with BuildPart() as bp:
            with BuildSketch():
                Polygon(local_xy, align=None)
            extrude(amount=thick, taper=8.0)
        part = bp.part.moved(Pos(cx, cy, z_base) * Rot(rx, ry, rz))
        solids.append(part)

    for idx, (deg, r, length, wid, z_base, thick) in enumerate(splinter_specs):
        cx, cy = polar_xy(r, deg)
        pts = [(0.0, length), (wid, -length * 0.2), (-wid * 0.3, -length * 0.7), (-wid * 0.85, length * 0.08)]
        with BuildPart() as bp:
            with BuildSketch():
                Polygon(pts, align=None)
            extrude(amount=thick, taper=7.0)
        part = bp.part.moved(Pos(cx, cy, z_base) * Rot((idx * 17) % 24 - 12, (idx * 23) % 24 - 12, -deg + (idx * 19) % 40))
        solids.append(part)

    return Compound(solids)


def build_celestial_glyph_ring():
    """Floating inner orbital ring with 12 raised geometric diamond nodes deep inside the chamber."""
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_GLYPH_BASE)):
            Circle(R_GLYPH_OUT)
            Circle(R_GLYPH_IN, mode=Mode.SUBTRACT)
        extrude(amount=GLYPH_THICK)

        # 12 raised faceted diamond nodes evenly spaced around the orbital track
        r_mid = (R_GLYPH_IN + R_GLYPH_OUT) * 0.5
        with BuildSketch(Plane.XY.offset(Z_GLYPH_BASE + GLYPH_THICK)):
            for i in range(12):
                deg = i * 30.0 + 15.0
                cx, cy = polar_xy(r_mid, deg)
                with Locations(Pos(cx, cy) * Rot(0, 0, -deg)):
                    Polygon([(0, 2.8), (1.9, 0), (0, -2.8), (-1.9, 0)], align=None)
        extrude(amount=1.4, taper=14.0)

    return bp.part


def build_inner_rete():
    """Pierced 3D sharp-pointed 12-petal Gothic/astrolabe lancet filigree crown."""
    petals = 12
    step = 360.0 / petals
    half = step * 0.5

    def lancet_outline(r_valley: float, r_tip: float, r_mid: float) -> list[tuple[float, float]]:
        pts = []
        for i in range(petals):
            center = i * step
            pts.append(polar_xy(r_valley, center - half))
            pts.append(polar_xy(r_mid, center - half * 0.42))
            pts.append(polar_xy(r_tip, center))
            pts.append(polar_xy(r_mid, center + half * 0.42))
        return pts

    outer_poly = lancet_outline(R_RETE_VALLEY + 3.2, R_RETE_TIP, 38.5)
    inner_poly = lancet_outline(R_RETE_VALLEY, R_RETE_TIP - 5.2, 34.5)

    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(Z_RETE_BASE)):
            # Pierced 12-point sharp lancet crown
            Polygon(outer_poly, align=None)
            Polygon(inner_poly, align=None, mode=Mode.SUBTRACT)
            # Inner altitude collar ring
            Circle(R_RETE_VALLEY + 2.2)
            Circle(R_RETE_VALLEY - 1.0, mode=Mode.SUBTRACT)
            # Outer perimeter ring connecting tips cleanly
            Circle(R_RETE_TIP + 1.4)
            Circle(R_RETE_TIP - 0.8, mode=Mode.SUBTRACT)
            # 12 slender radial spokes
            for i in range(12):
                deg = i * 30.0
                cx, cy = polar_xy((R_RETE_VALLEY + R_RETE_TIP) * 0.5, deg)
                with Locations(Pos(cx, cy) * Rot(0, 0, -deg)):
                    Rectangle(1.05, R_RETE_TIP - R_RETE_VALLEY)
        extrude(amount=RETE_THICK)

    return bp.part


def build_hand_hour():
    """3D sculpted pierced-lozenge horological hour hand pointing along +Y (12 o'clock)."""
    z0 = 3.2
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            Polygon(
                [
                    (0.0, 46.5),
                    (2.3, 29.0),
                    (1.1, 9.0),
                    (1.5, -12.5),
                    (0.0, -16.5),
                    (-1.5, -12.5),
                    (-1.1, 9.0),
                    (-2.3, 29.0),
                ],
                align=None,
            )
            # Pierced diamond cutout inside the blade
            Polygon([(0.0, 34.5), (1.05, 29.0), (0.0, 23.2), (-1.05, 29.0)], align=None, mode=Mode.SUBTRACT)
        extrude(amount=2.1, taper=8.0)
    return bp.part


def build_hand_minute():
    """3D slender horological minute needle with diamond collar & diamond tail pointing along +Y."""
    z0 = 6.2
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            Polygon(
                [
                    (0.0, 66.5),
                    (1.05, 42.0),
                    (0.85, -15.5),
                    (0.0, -19.5),
                    (-0.85, -15.5),
                    (-1.05, 42.0),
                ],
                align=None,
            )
            # Sculpted diamond collar
            Polygon([(0.0, 52.5), (2.0, 49.0), (0.0, 45.5), (-2.0, 49.0)], align=None)
            # Sharp diamond counterweight finial
            Polygon([(0.0, -13.5), (2.0, -17.0), (0.0, -20.5), (-2.0, -17.0)], align=None)
            Polygon([(0.0, -15.0), (0.95, -17.0), (0.0, -19.0), (-0.95, -17.0)], align=None, mode=Mode.SUBTRACT)
        extrude(amount=1.8, taper=7.0)
    return bp.part


def build_hand_second():
    """Ultra-fine 3D sweep second hand with tiny spear tip and diamond tail."""
    z0 = 8.9
    with BuildPart() as bp:
        with BuildSketch(Plane.XY.offset(z0)):
            Rectangle(0.65, 89.0)
            with Locations((0, 26.0)):
                pass
        extrude(amount=1.1)
    # Re-center shaft from y = -18 to +71 cleanly
    with BuildPart() as bp2:
        with BuildSketch(Plane.XY.offset(z0)):
            with Locations((0.0, 26.5)):
                Rectangle(0.62, 89.0)
            Polygon([(0.0, 63.5), (1.3, 61.0), (0.0, 58.5), (-1.3, 61.0)], align=None)
            Polygon([(0.0, -16.0), (1.25, -18.5), (0.0, -21.0), (-1.25, -18.5)], align=None)
        extrude(amount=1.15)
    return bp2.part


def build_central_core():
    """3D stepped machined central observatory hub rising from chamber floor through hands to domed cap."""
    with BuildPart() as bp:
        # Central spindle column anchoring hands to chamber floor
        with Locations((0, 0, Z_CHAMBER_FLOOR)):
            Cylinder(radius=4.8, height=29.5, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # Raised observatory hub bezel drum (z = +8.5 .. +13.0)
        with Locations((0, 0, 8.5)):
            Cylinder(radius=12.4, height=4.4, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # Chamfered outer edge on hub cap
        top_rim = bp.edges().filter_by(lambda e: abs(e.center().Z - 12.9) < 0.2 and e.radius > 11.0)
        chamfer(top_rim, length=1.1)

        # Shallow recessed aperture bowl inside central hub
        with Locations((0, 0, 11.2)):
            Cylinder(radius=9.6, height=3.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 8-point sculpted compass star burst inside the hub
        star_pts = []
        for i in range(16):
            deg = i * 22.5
            r = 8.4 if i % 4 == 0 else (5.0 if i % 2 == 0 else 2.2)
            star_pts.append(polar_xy(r, deg))
        with BuildSketch(Plane.XY.offset(11.2)):
            Polygon(star_pts, align=None)
        extrude(amount=1.5, taper=12.0)

        # Raised luminous center gem/pupil
        with Locations((0, 0, 12.0)):
            Cylinder(radius=2.6, height=2.2, align=(Align.CENTER, Align.CENTER, Align.MIN))

    return bp.part


def shape_to_trimesh(shape, tolerance: float = 0.22, angular_tolerance: float = 0.25) -> trimesh.Trimesh:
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
    # Normalize scale: 100 mm -> 1.0 world unit for clean Three.js scene integration
    mesh.apply_scale(0.01)
    return mesh


def build_and_export(out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    glb_path = out_dir / "astraeum_clock.glb"

    print("Building parametric B-Rep horological parts...")
    case_part = build_cylinder_case()
    halo_part = build_outer_halo()
    vernier_part = build_vernier_ring()
    dial_main, dial_upper_left = build_dial_cartouches()
    shards_part = build_crystal_shards()
    glyph_part = build_celestial_glyph_ring()
    rete_part = build_inner_rete()
    hand_hour = build_hand_hour()
    hand_minute = build_hand_minute()
    hand_second = build_hand_second()
    core_part = build_central_core()

    named_parts = [
        ("cylinder_case", case_part, 0.25, [33, 27, 53, 255]),
        ("ring_outer_halo", halo_part, 0.22, [169, 149, 216, 255]),
        ("ring_vernier", vernier_part, 0.20, [201, 184, 239, 255]),
        ("dial_intact_main", dial_main, 0.20, [74, 61, 118, 255]),
        ("dial_intact_upper_left", dial_upper_left, 0.20, [74, 61, 118, 255]),
        ("crystal_shards", shards_part, 0.18, [185, 168, 230, 255]),
        ("ring_celestial_glyphs", glyph_part, 0.22, [169, 149, 216, 255]),
        ("ring_inner_rete", rete_part, 0.18, [201, 184, 239, 255]),
        ("hand_hour", hand_hour, 0.15, [231, 226, 242, 255]),
        ("hand_minute", hand_minute, 0.15, [240, 237, 247, 255]),
        ("hand_second", hand_second, 0.15, [201, 184, 239, 255]),
        ("central_core", core_part, 0.16, [231, 226, 242, 255]),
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
