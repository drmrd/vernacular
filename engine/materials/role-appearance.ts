import * as THREE from 'three'

import { builtinGutterLiners, type GutterLiner } from '../../core'
import type { SurfaceRole } from './material-provider'

/** A light warm gray shared by every wall and room surface role until painting assigns colors. */
export const NEUTRAL_COLOR = 0xd8d4cc
/** A door leaf reads slightly darker than the wall so it is legible set into the opening. */
export const LEAF_COLOR = 0xb9b0a2
/** A faint blue-gray so the glass reads as glazing. */
export const GLASS_COLOR = 0xbcd2da
/** Low enough that the room reads through the window. */
export const GLASS_OPACITY = 0.3
/** A clear, saturated red so an unloaded-asset massing box reads as a placeholder, not a real surface. */
export const FURNITURE_COLOR = 0xcc3333
/** Low enough that the placeholder box reads as a translucent stand-in. */
export const FURNITURE_OPACITY = 0.3
/** A desaturated cool gray so a failed-load massing box reads as inert, distinct from the unloaded red. */
export const FURNITURE_FAILED_COLOR = 0x6a6a6a
/** A touch more opaque than the unloaded box, reinforcing that this is the final state, not in-flight. */
export const FURNITURE_FAILED_OPACITY = 0.45
/** A warm amber so a still-loading massing box reads as in-flight, distinct from the unloaded red and the failed gray. */
export const FURNITURE_LOADING_COLOR = 0xddaa33
/** Matches the failed box's weight so the loading state reads as a deliberate appearance, not the translucent unloaded stand-in. */
export const FURNITURE_LOADING_OPACITY = 0.45
/** A dark slate gray so a roof covering reads apart from the walls. */
export const ROOFING_COLOR = 0x5f5a55
/** A warm off-white so eaves and fascia trim read as painted woodwork. */
export const TRIM_COLOR = 0xece8df
/** A muted brick red so masonry reads as brick. */
export const MASONRY_COLOR = 0x8f5a48
/** A light warm gray so a stone sill or lintel reads as cut stone against the wall around it. */
export const STONE_TRIM_COLOR = 0xd9d2c0
/** A weathered gray-tan so a porch deck and its steps read as bare boards before a finish is chosen. */
export const DECKING_COLOR = 0x9a8f80
/** A pale warm gray so stone reads apart from brick masonry and from bare boards. */
export const STONE_COLOR = 0xb8b4a8
function depthBiasParameters(bias: {
  factor: number
  units: number
}): THREE.MeshStandardMaterialParameters {
  return { polygonOffset: true, polygonOffsetFactor: bias.factor, polygonOffsetUnits: bias.units }
}

/**
 * The slab top and the wall base share the Y = 0 finished-floor datum and overlap in plan under
 * every wall (ADR-0076), so the two coplanar faces z-fight on camera orbit. Push the slab top back
 * in depth with a positive polygon offset so the coincident wall base wins the depth contest
 * deterministically, leaving the spec datum and all geometry untouched.
 */
export const SLAB_TOP_DEPTH_BIAS = { factor: 1, units: 1 } as const

/**
 * The polygon-offset fields that push the slab top back in depth (see SLAB_TOP_DEPTH_BIAS). The
 * 'top' role spreads these, and a finished surface keeps them because it starts from the parameters
 * of its role.
 */
export function slabTopDepthBiasParameters(): THREE.MeshStandardMaterialParameters {
  return depthBiasParameters(SLAB_TOP_DEPTH_BIAS)
}

/**
 * The ground plane and the finished-floor slab top both sit at the Y = 0 datum facing up and
 * overlap in plan under the whole footprint, so they z-fight. The ordering is layered: the slab
 * top is pushed back so the coincident wall base wins (SLAB_TOP_DEPTH_BIAS, ADR-0102), and the
 * ground plane is pushed back farther still, so the floor slab top wins over the lawn and the
 * finished floor draws over the grass where the two coplanar faces meet. Both fields stay strictly
 * greater than the slab top's so the ground plane always loses to the floor it sits beneath.
 */
export const GROUND_PLANE_DEPTH_BIAS = {
  factor: SLAB_TOP_DEPTH_BIAS.factor + 1,
  units: SLAB_TOP_DEPTH_BIAS.units + 1,
} as const

/** The polygon-offset fields that push the ground plane back in depth (see GROUND_PLANE_DEPTH_BIAS). */
export function groundPlaneDepthBiasParameters(): THREE.MeshStandardMaterialParameters {
  return depthBiasParameters(GROUND_PLANE_DEPTH_BIAS)
}

/**
 * A furniture massing box rests its base cap on the Y = 0 datum, coplanar with the slab top and,
 * on grade, with the ground plane. The cap is transparent and writes no depth, so it never wins a
 * depth write; a positive polygon offset instead raises its tested depth so it loses the depth test
 * to whichever opaque surface it sits on. It is the last rung of the Y = 0 ladder, pushed one rung
 * past the ground plane so it loses to every opaque surface it can rest on (the unbiased wall base,
 * the slab top, and the ground plane). Both fields stay strictly greater than the ground plane's,
 * so the derivation keeps the whole ladder one strictly increasing sequence (ADR-0141).
 */
export const FURNITURE_BASE_DEPTH_BIAS = {
  factor: GROUND_PLANE_DEPTH_BIAS.factor + 1,
  units: GROUND_PLANE_DEPTH_BIAS.units + 1,
} as const

/**
 * The polygon-offset fields that push the furniture base cap back in depth (see
 * FURNITURE_BASE_DEPTH_BIAS). The furniture builder spreads these into the base-cap material alongside its state
 * appearance, so only the cap is biased and the box sides and top stay unbiased.
 */
export function furnitureBaseDepthBiasParameters(): THREE.MeshStandardMaterialParameters {
  return depthBiasParameters(FURNITURE_BASE_DEPTH_BIAS)
}

/**
 * A window sash frame fills the opening flush with the wall reveal faces, so the two coplanar,
 * back-to-back faces z-fight. The sash frame is the finished element the viewer should see, so the
 * unbiased 'leaf' sash wins and the 'reveal' role is pushed back one rung. This is the last rung of
 * the ladder, derived from the furniture base plus one so the whole ladder stays one strictly
 * increasing sequence with a single source of truth. The reveal contest sits on its own plane
 * inside the wall thickness and never shares depth with the Y = 0 surfaces, so its absolute rung
 * only has to beat the unbiased sash leaf, which any positive rung does (ADR-0141).
 */
export const REVEAL_DEPTH_BIAS = {
  factor: FURNITURE_BASE_DEPTH_BIAS.factor + 1,
  units: FURNITURE_BASE_DEPTH_BIAS.units + 1,
} as const

/**
 * The polygon-offset fields that push the window reveal back in depth (see REVEAL_DEPTH_BIAS).
 * The reveal role spreads these into its material spec so only the reveal faces are biased and the
 * flush sash leaf wins.
 */
export function revealDepthBiasParameters(): THREE.MeshStandardMaterialParameters {
  return depthBiasParameters(REVEAL_DEPTH_BIAS)
}

/**
 * The base of an upper floor slab lies `SLAB_SIDE_FACE_INSET_MM` above the wall tops of the story
 * below, too close to the plane of that story's room ceilings and porch ceilings for depth to tell
 * them apart, and it faces down as they do. Those ceilings are what the viewer should see and they
 * are unbiased, so the slab base takes the first rung behind them. This contest has a plane of its
 * own, so the rung does not continue the Y = 0 ladder. It must stay low: at a low angle a larger
 * offset would show the walls of the upper story, which stand only the slab depth farther back,
 * through the slab base.
 */
export const SLAB_BASE_DEPTH_BIAS = { factor: 1, units: 1 } as const

/** The polygon-offset fields that push the slab base back in depth (see SLAB_BASE_DEPTH_BIAS). */
export function slabBaseDepthBiasParameters(): THREE.MeshStandardMaterialParameters {
  return depthBiasParameters(SLAB_BASE_DEPTH_BIAS)
}

/**
 * The edge overlay draws a line across the floors of a box gutter where two troughs meet at a
 * miter. The line lies in the plane of both floors, so the floors take the first rung behind it. A
 * plane of its own holds this contest, so the rung does not continue the Y = 0 ladder. The sides
 * and the ends of the lining stay unbiased: they stand 1 mm in front of a wall or a fascia, and an
 * offset would let that surface show through them.
 */
export const GUTTER_FLOOR_DEPTH_BIAS = { factor: 1, units: 1 } as const

/**
 * The top of a stone that a roof lowers lies only `SLAB_SIDE_FACE_INSET_MM` under the roofing, or
 * under the floor of a box gutter, too close for depth to tell them apart at a distance. That floor
 * is already pushed back, so the top of the stone takes the rung behind it (ADR-0310). The front and
 * the ends of the stone stay unbiased, because the wall face just behind the front could then show
 * through it.
 */
export const STONE_TOP_DEPTH_BIAS = {
  factor: GUTTER_FLOOR_DEPTH_BIAS.factor + 1,
  units: GUTTER_FLOOR_DEPTH_BIAS.units + 1,
} as const

export function gutterLiningRole(liner: GutterLiner): SurfaceRole {
  return `gutterLining-${liner}`
}

export function gutterFloorRole(liner: GutterLiner): SurfaceRole {
  return `gutterFloor-${liner}`
}

/**
 * The standard-material parameters for each surface role that departs from the neutral default.
 * Glass is transparent and writes no depth so it blends without occluding the room behind it; the
 * fill parts and the stones of an opening are boxes whose face orientation depends on the opening
 * normal sign, so leaf, glass, and stone trim render double-sided rather than pinning a per-opening
 * winding. The 'top', 'slabBase', 'reveal', 'stoneTopUnderRoof', and gutter floor roles
 * spread in their depth-bias offsets so the coincident faces they sit behind win the depth contest.
 * The depth-bias helpers are pure and constant-derived, so this table is evaluated once at load.
 */
const ROLE_MATERIAL_PARAMETERS: Partial<Record<SurfaceRole, THREE.MeshStandardMaterialParameters>> =
  {
    glass: {
      color: GLASS_COLOR,
      name: 'glass',
      transparent: true,
      opacity: GLASS_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
    furniture: {
      color: FURNITURE_COLOR,
      name: 'furniture',
      transparent: true,
      opacity: FURNITURE_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
    furnitureFailed: {
      color: FURNITURE_FAILED_COLOR,
      name: 'furnitureFailed',
      transparent: true,
      opacity: FURNITURE_FAILED_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
    furnitureLoading: {
      color: FURNITURE_LOADING_COLOR,
      name: 'furnitureLoading',
      transparent: true,
      opacity: FURNITURE_LOADING_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
    leaf: { color: LEAF_COLOR, name: 'leaf', side: THREE.DoubleSide },
    roofing: { color: ROOFING_COLOR, name: 'roofing', side: THREE.DoubleSide },
    trim: { color: TRIM_COLOR, name: 'trim' },
    masonry: { color: MASONRY_COLOR, name: 'masonry' },
    stoneTrim: { color: STONE_TRIM_COLOR, name: 'stoneTrim', side: THREE.DoubleSide },
    stoneTopUnderRoof: {
      color: STONE_TRIM_COLOR,
      name: 'stoneTopUnderRoof',
      side: THREE.DoubleSide,
      ...depthBiasParameters(STONE_TOP_DEPTH_BIAS),
    },
    decking: { color: DECKING_COLOR, name: 'decking' },
    stone: { color: STONE_COLOR, name: 'stone' },
    top: {
      color: NEUTRAL_COLOR,
      name: 'top',
      ...slabTopDepthBiasParameters(),
    },
    slabBase: {
      color: NEUTRAL_COLOR,
      name: 'slabBase',
      ...slabBaseDepthBiasParameters(),
    },
    reveal: {
      color: NEUTRAL_COLOR,
      name: 'reveal',
      ...revealDepthBiasParameters(),
    },
    ...Object.fromEntries(
      Object.values(builtinGutterLiners.entries).flatMap(({ id, color }) => {
        const role = gutterLiningRole(id)
        const floorRole = gutterFloorRole(id)
        return [
          [role, { color, name: role }],
          [floorRole, { color, name: floorRole, ...depthBiasParameters(GUTTER_FLOOR_DEPTH_BIAS) }],
        ]
      }),
    ),
  }

/**
 * The standard-material parameters for a surface role: a table lookup for the roles that depart from
 * the neutral appearance (see ROLE_MATERIAL_PARAMETERS), falling through to the light warm gray for
 * every other role.
 */
export function roleMaterialParameters(role: SurfaceRole): THREE.MeshStandardMaterialParameters {
  return ROLE_MATERIAL_PARAMETERS[role] ?? { color: NEUTRAL_COLOR, name: role }
}
