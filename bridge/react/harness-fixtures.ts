import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  deriveSceneGraph,
  furnitureFootprintCorners,
  linePath,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  sceneGraphOf,
  type Wall,
  withRoomSide,
  type WallSceneNode,
} from '../../core'
import {
  buildAdjacentRoomsFinishesFixture,
  buildAdjacentRoomsFixture,
} from './adjacent-rooms-fixture'
import { BAY_AND_BOW_HARNESS_FIXTURES } from './bay-and-bow-harness-fixtures'
import { BOX_GUTTER_HARNESS_FIXTURES } from './box-gutter-harness-fixtures'
import { CHIMNEY_BREAST_HARNESS_FIXTURES } from './chimney-breast-harness-fixtures'
import { CANTED_BAY_HARNESS_FIXTURES } from './canted-bay-harness-fixtures'
import { EDGE_COURTYARD_HARNESS_FIXTURES } from './edge-courtyard-harness-fixtures'
import { EVERY_ROOF_HARNESS_FIXTURES } from './every-roof-harness-fixtures'
import { MASONRY_OPENINGS_HARNESS_FIXTURES } from './masonry-openings-harness-fixtures'
import { PORCH_GHOST_HARNESS_FIXTURES } from './porch-ghost-harness-fixtures'
import { PORCH_HARNESS_FIXTURES } from './porch-harness-fixtures'
import { INSIDE_CORNER_PORCH_HARNESS_FIXTURES } from './inside-corner-porch-harness-fixtures'
import { PORCH_MANSARD_HARNESS_FIXTURES } from './porch-mansard-harness-fixtures'
import { PORCH_STONE_STEPS_HARNESS_FIXTURES } from './porch-stone-steps-harness-fixtures'
import { ROOF_HARNESS_FIXTURES } from './roof-harness-fixtures'
import { SHED_ROOF_PORCH_HARNESS_FIXTURES } from './shed-roof-porch-harness-fixtures'
import { STORY_JOINT_HARNESS_FIXTURES } from './story-joint-harness-fixtures'
import { TWO_PLANE_ROOF_HARNESS_FIXTURES } from './two-plane-roof-harness-fixtures'

// A fixed four-wall room (a 4000 by 3000 mm rectangle, 120 mm walls, 2600 mm tall) so
// the harness renders the first lit wall shell rather than an empty scene. The ids and
// dimensions are fixed, so the framed camera and the rendered frame are deterministic.
const SHELL_THICKNESS = 120
const SHELL_HEIGHT = 2600
const SHELL_WIDTH_X = 4000
const SHELL_DEPTH_Z = 3000
// Half the 120 mm wall thickness: the clear floor area sits inset from the
// centerline rectangle by this much, meeting the inner faces of the walls.
const SHELL_CLEAR_INSET = 60

function shellWall(name: string, start: Point, end: Point): WallSceneNode {
  return {
    id: `wall:${name}`,
    kind: 'wall',
    element: { kind: 'wall', id: name },
    floorId: 'demo',
    path: linePath(start, end),
    thickness: SHELL_THICKNESS,
    height: SHELL_HEIGHT,
  }
}

// The single room the four walls enclose: its floor slab and ceiling render
// alongside the walls so the harness baseline covers the room shell. The slab
// reaches the walls' outer faces (`outerPolygon`, ADR-0076) while the ceiling
// stays over the clear interior (`clearPolygon`).
const SHELL_ROOM: RoomSceneNode = {
  id: 'room:demo',
  kind: 'room',
  element: { kind: 'room', id: 'demo' },
  floorId: 'demo',
  polygon: [
    { x: 0, y: 0 },
    { x: SHELL_WIDTH_X, y: 0 },
    { x: SHELL_WIDTH_X, y: SHELL_DEPTH_Z },
    { x: 0, y: SHELL_DEPTH_Z },
  ],
  clearPolygon: [
    { x: SHELL_CLEAR_INSET, y: SHELL_CLEAR_INSET },
    { x: SHELL_WIDTH_X - SHELL_CLEAR_INSET, y: SHELL_CLEAR_INSET },
    { x: SHELL_WIDTH_X - SHELL_CLEAR_INSET, y: SHELL_DEPTH_Z - SHELL_CLEAR_INSET },
    { x: SHELL_CLEAR_INSET, y: SHELL_DEPTH_Z - SHELL_CLEAR_INSET },
  ],
  // The centerline rectangle grown outward by the same half-thickness, so the slab
  // meets the outer faces of the walls rather than their inner faces.
  outerPolygon: [
    { x: -SHELL_CLEAR_INSET, y: -SHELL_CLEAR_INSET },
    { x: SHELL_WIDTH_X + SHELL_CLEAR_INSET, y: -SHELL_CLEAR_INSET },
    { x: SHELL_WIDTH_X + SHELL_CLEAR_INSET, y: SHELL_DEPTH_Z + SHELL_CLEAR_INSET },
    { x: -SHELL_CLEAR_INSET, y: SHELL_DEPTH_Z + SHELL_CLEAR_INSET },
  ],
  area: (SHELL_WIDTH_X - SHELL_THICKNESS) * (SHELL_DEPTH_Z - SHELL_THICKNESS),
  ceilingHeight: SHELL_HEIGHT,
}

// The room side of a hand-built opening, from the same rule the derived scene graph uses.
// The literal shell walls are 120 mm with no construction profile, so their raw and effective
// thickness are both SHELL_THICKNESS.
function withShellRoomSide(node: OpeningSceneNode): OpeningSceneNode {
  return withRoomSide(node, [SHELL_ROOM], SHELL_THICKNESS)
}

// A single-swing door centered in the south wall, so the harness baseline shows a
// real void cut through a wall (head and jambs lined with reveals, open to the
// floor). `hostWallId` is the south wall's model id (the `wall:` prefix stripped).
const DOOR_WIDTH = 900
const DOOR_HEIGHT = 2032
// The room lies on the +y side of the south wall, so the door's room side is 'positive'.
const SHELL_DOOR: OpeningSceneNode = withShellRoomSide({
  id: 'opening:south-door',
  kind: 'opening',
  element: { kind: 'opening', id: 'south-door' },
  floorId: 'demo',
  type: 'single-swing-door',
  hostWallId: 'south',
  center: { x: SHELL_WIDTH_X / 2, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: DOOR_WIDTH,
  height: DOOR_HEIGHT,
  sillHeight: 0,
  hostThickness: SHELL_THICKNESS,
  orientation: { hinge: 'start', facing: 'positive' },
})

// A double-hung window centered in the east wall, so the harness baseline shows a
// sash frame and a semi-transparent glass pane (the room reading through it). The
// east wall runs along +y, so `along` is {0, 1} and the wall normal is across it.
const WINDOW_WIDTH = 1000
const WINDOW_HEIGHT = 1200
const WINDOW_SILL = 900
const EAST_WINDOW_WITHOUT_ROOM_SIDE: OpeningSceneNode = {
  id: 'opening:east-window',
  kind: 'opening',
  element: { kind: 'opening', id: 'east-window' },
  floorId: 'demo',
  type: 'double-hung-window',
  hostWallId: 'east',
  center: { x: SHELL_WIDTH_X, y: SHELL_DEPTH_Z / 2 },
  along: { x: 0, y: 1 },
  normal: { x: 1, y: 0 },
  width: WINDOW_WIDTH,
  height: WINDOW_HEIGHT,
  sillHeight: WINDOW_SILL,
  hostThickness: SHELL_THICKNESS,
  orientation: { hinge: 'start', facing: 'positive' },
}
// The room lies on the -x side of the east wall, so the window's room side is 'negative'.
const SHELL_WINDOW: OpeningSceneNode = withShellRoomSide(EAST_WINDOW_WITHOUT_ROOM_SIDE)

const SHELL_FIXTURE: SceneGraph = sceneGraphOf({
  nodes: [{ id: 'floor:demo', kind: 'floor', name: 'Demo', elevation: 0 }],
  walls: [
    shellWall('south', { x: 0, y: 0 }, { x: SHELL_WIDTH_X, y: 0 }),
    shellWall('east', { x: SHELL_WIDTH_X, y: 0 }, { x: SHELL_WIDTH_X, y: SHELL_DEPTH_Z }),
    shellWall('north', { x: SHELL_WIDTH_X, y: SHELL_DEPTH_Z }, { x: 0, y: SHELL_DEPTH_Z }),
    shellWall('west', { x: 0, y: SHELL_DEPTH_Z }, { x: 0, y: 0 }),
  ],
  rooms: [SHELL_ROOM],
  underlays: [],
  openings: [SHELL_DOOR, SHELL_WINDOW],
  dimensions: [],
  stairs: [],
  furniture: [],
})

// The shell with one more double-hung window centered at plan x 800 in the south wall,
// clear of the door (plan x 1550 to 2450), so a south-facing opening can admit daylight.
const SOUTH_WINDOW_CENTER_X = 800
// The room lies on the +y side of the south wall, so this window's room side is 'positive'.
const SHELL_SOUTH_WINDOW: OpeningSceneNode = withShellRoomSide({
  ...EAST_WINDOW_WITHOUT_ROOM_SIDE,
  id: 'opening:south-window',
  element: { kind: 'opening', id: 'south-window' },
  hostWallId: 'south',
  center: { x: SOUTH_WINDOW_CENTER_X, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
})
const SHELL_SOUTH_WINDOW_FIXTURE: SceneGraph = sceneGraphOf({
  ...SHELL_FIXTURE,
  openings: [...SHELL_FIXTURE.openings, SHELL_SOUTH_WINDOW],
})

// A second fixture that exercises the generalized junction geometry (ADR-0080): a
// through-wall with a partition teeing into its middle (a T-junction, which
// buildWallGraph splits at the tee), whose far end is a three-way apex where two bay
// walls fan out at an acute angle. The baseline confirms these busier junctions read
// as one solid with opaque tops and no spikes, which the four-corner shell does not
// cover. Walls only (no rooms or openings), so the frame is the junction geometry.
const JUNCTION_APEX: Point = { x: 2000, y: 2000 }
const JUNCTION_FIXTURE: SceneGraph = sceneGraphOf({
  nodes: [{ id: 'floor:demo', kind: 'floor', name: 'Demo', elevation: 0 }],
  walls: [
    // Through-wall; the partition's foot at (2000, 0) splits it into a T-junction.
    shellWall('through', { x: 0, y: 0 }, { x: 4000, y: 0 }),
    shellWall('partition', { x: 2000, y: 0 }, JUNCTION_APEX),
    // Two bay walls fan from the apex at an acute included angle: a three-way junction.
    shellWall('bay-left', JUNCTION_APEX, { x: 1500, y: 4000 }),
    shellWall('bay-right', JUNCTION_APEX, { x: 2500, y: 4000 }),
  ],
  rooms: [],
  underlays: [],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [],
})

// A third fixture that places one furniture massing box in the middle of the wall
// shell, so the baseline confirms a placed piece renders as a solid neutral prism
// standing on the floor at its footprint and height (the massing model, ADR-0094).
// A 1200 by 600 mm footprint, 1500 mm tall (a cabinet, chosen tall enough to read
// clearly against the neutral floor), centered in the 4000 by 3000 mm room at
// elevation 0. The corners come from the same helper the scene graph derives with.
const FURNITURE_WIDTH = 1200
const FURNITURE_DEPTH = 600
const FURNITURE_BOX_HEIGHT = 1500
const FURNITURE_CENTER: Point = { x: SHELL_WIDTH_X / 2, y: SHELL_DEPTH_Z / 2 }
const SHELL_FURNITURE: FurnitureSceneNode = {
  id: 'furniture:demo-piece',
  kind: 'furniture',
  element: { kind: 'furniture', id: 'demo-piece' },
  floorId: 'demo',
  footprintCorners: furnitureFootprintCorners(FURNITURE_CENTER, 0, {
    width: FURNITURE_WIDTH,
    depth: FURNITURE_DEPTH,
  }),
  elevationZ: 0,
  height: FURNITURE_BOX_HEIGHT,
  assetRef: { scope: 'project', contentHash: 'harness-only' },
}
const FURNITURE_FIXTURE: SceneGraph = sceneGraphOf({
  ...SHELL_FIXTURE,
  furniture: [SHELL_FURNITURE],
})

// A fixture that raises one furniture box 2700 mm off the ground over the open lawn
// 4000 mm south of the south wall (plan y -4000), so the equinox-noon sun, about 25 degrees
// east of south and about 47 degrees above the horizon (America/New_York is on daylight time),
// throws the box's shadow about 2300 mm north and 1100 mm west of it onto sunlit lawn, clear of
// the shell's own shadow. The baseline witnesses that a shadow follows the raised model.
const RAISED_FURNITURE_ELEVATION = 2700
const RAISED_FURNITURE_HEIGHT = 300
const RAISED_FURNITURE_DISTANCE_SOUTH = 4000
const RAISED_FURNITURE_CENTER: Point = {
  x: SHELL_WIDTH_X / 2,
  y: -RAISED_FURNITURE_DISTANCE_SOUTH,
}
const RAISED_FURNITURE: FurnitureSceneNode = {
  ...SHELL_FURNITURE,
  id: 'furniture:raised-piece',
  footprintCorners: furnitureFootprintCorners(RAISED_FURNITURE_CENTER, 0, {
    width: FURNITURE_WIDTH,
    depth: FURNITURE_DEPTH,
  }),
  elevationZ: RAISED_FURNITURE_ELEVATION,
  height: RAISED_FURNITURE_HEIGHT,
}
const RAISED_FURNITURE_FIXTURE: SceneGraph = sceneGraphOf({
  ...SHELL_FIXTURE,
  furniture: [RAISED_FURNITURE],
})

// One 6000 by 4000 mm room, built through the real derive pipeline, with the shell's wall
// and floor ids so the harness paint reaches it. A floor-high 2100 mm door sits in the south
// wall, and a 900 mm return wall stands inward from the south wall beside the door, so one frame
// shows a long face, a short face, a corner, and a door. The harness paint names the four outer
// walls only, so the return wall's faces stay unpainted.
const IMAGE_TEXTURES_WIDTH = 6000
const IMAGE_TEXTURES_DEPTH = 4000
const IMAGE_TEXTURES_DOOR_CENTER = 1500
const IMAGE_TEXTURES_DOOR_HEIGHT = 2100
const IMAGE_TEXTURES_RETURN_X = 2500
const IMAGE_TEXTURES_RETURN_LENGTH = 900

function imageTexturesWalls(): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: IMAGE_TEXTURES_WIDTH, y: 0 },
    { x: IMAGE_TEXTURES_WIDTH, y: IMAGE_TEXTURES_DEPTH },
    { x: 0, y: IMAGE_TEXTURES_DEPTH },
  ]
  const outerWallIds = ['south', 'east', 'north', 'west']
  const walls = outerWallIds.map((id, index) =>
    createWall(corners[index] as Point, corners[(index + 1) % corners.length] as Point, { id }),
  )
  walls.push(
    createWall(
      { x: IMAGE_TEXTURES_RETURN_X, y: 0 },
      { x: IMAGE_TEXTURES_RETURN_X, y: IMAGE_TEXTURES_RETURN_LENGTH },
      { id: 'return' },
    ),
  )
  return walls
}

function buildImageTexturesFixture(): SceneGraph {
  const walls = imageTexturesWalls()
  const floor = {
    ...createFloor('Image textures', { id: 'demo', walls }),
    openings: [
      createOpening({
        id: 'south-door',
        type: 'single-swing-door',
        hostWallId: 'south',
        position: IMAGE_TEXTURES_DOOR_CENTER,
        height: IMAGE_TEXTURES_DOOR_HEIGHT,
        sillHeight: 0,
      }),
    ],
  }
  return deriveSceneGraph({
    ...createEmptyProject({
      name: 'Image textures',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [floor],
  })
}

/**
 * The harness fixtures, selected by the `scene` prop / `?scene=` query parameter.
 * `adjacent-rooms` is two rooms sharing an interior wall, built through the real
 * derive pipeline so the rendered slabs meet at the wall centerline (ADR-0129) and
 * step their side faces off the shared plane (ADR-0150); a companion camera pose
 * (see `resolveHarnessCameraPose`) views that shared slab boundary from below the
 * floor, the one place a static frame can witness the formerly z-fighting pair
 * (issue #402).
 */
export const HARNESS_FIXTURES = {
  shell: SHELL_FIXTURE,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'shell-south-window': SHELL_SOUTH_WINDOW_FIXTURE,
  junctions: JUNCTION_FIXTURE,
  furniture: FURNITURE_FIXTURE,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'furniture-raised': RAISED_FURNITURE_FIXTURE,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value matching the baseline filename, not a code identifier
  'adjacent-rooms': buildAdjacentRoomsFixture(),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'adjacent-rooms-finishes': buildAdjacentRoomsFinishesFixture(),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'image-textures': buildImageTexturesFixture(),
  ...ROOF_HARNESS_FIXTURES,
  ...PORCH_HARNESS_FIXTURES,
  ...PORCH_GHOST_HARNESS_FIXTURES,
  ...INSIDE_CORNER_PORCH_HARNESS_FIXTURES,
  ...PORCH_MANSARD_HARNESS_FIXTURES,
  ...PORCH_STONE_STEPS_HARNESS_FIXTURES,
  ...CANTED_BAY_HARNESS_FIXTURES,
  ...BAY_AND_BOW_HARNESS_FIXTURES,
  ...EVERY_ROOF_HARNESS_FIXTURES,
  ...CHIMNEY_BREAST_HARNESS_FIXTURES,
  ...TWO_PLANE_ROOF_HARNESS_FIXTURES,
  ...EDGE_COURTYARD_HARNESS_FIXTURES,
  ...BOX_GUTTER_HARNESS_FIXTURES,
  ...STORY_JOINT_HARNESS_FIXTURES,
  ...SHED_ROOF_PORCH_HARNESS_FIXTURES,
  ...MASONRY_OPENINGS_HARNESS_FIXTURES,
} as const

/** Which harness fixture to render; defaults to the wall-shell room. */
export type HarnessScene = keyof typeof HARNESS_FIXTURES
