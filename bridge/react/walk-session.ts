/**
 * What a first-person walk session is made of: the refs it advances, the live canvas it
 * drives, and the pure helpers that seed its pose and read its keyboard. The component
 * that mounts a session lives in walk-camera-controls.tsx; this module holds the parts
 * that carry no React runtime, so they can be read and tested on their own.
 */
import type { RefObject } from 'react'
import {
  emptyOpeningInteraction,
  keepOpenPartsOfTypes,
  WALK_EYE_HEIGHT_MM,
  advanceWalk,
  openOpeningIds,
  passableDoorIds,
  walkLookTarget,
  wallSegmentsForWalk,
  type OpenParts,
  type OpeningSceneNode,
  type SceneGraph,
  type WallSceneNode,
  type WallSegment,
  type WalkCollisionWorld,
  type WalkInput,
  type WalkState,
} from '../../core'
import type { OpeningMotionRefs } from './use-opening-motion'
import { takesLetters } from './text-entry'
import { interactFromWalk } from './walk-interaction'

// Maps a keyboard code to the movement flag it drives. A Map keeps the lookup result
// `... | undefined`, so an unmapped key (anything but WASD) is ignored cleanly.
const MOVEMENT_KEYS = new Map<string, 'forward' | 'back' | 'left' | 'right'>([
  ['KeyW', 'forward'],
  ['KeyS', 'back'],
  ['KeyA', 'left'],
  ['KeyD', 'right'],
])

// A key pressed with one of these belongs to a browser or system shortcut, not to the walk.
const SHORTCUT_MODIFIER_KEYS: ReadonlySet<string> = new Set(['Meta', 'Control', 'Alt'])

// The "use" key, the conventional first-person interact verb. It is read as a general
// interact action so other interactables (lights, drawers) can hook in here later.
const INTERACT_KEY = 'KeyE'

// A floor's own frame measures height from its datum, which is 0 there.
export const FLOOR_DATUM_MM = 0

// The walker's horizontal collision radius, in millimeters: how far the eye stays
// clear of any wall. The walker is 400 mm wide, so the narrow closet and pantry
// doors of old houses (16 and 18 in) let it through. The near plane of the camera
// follows this radius (scene-depth-range.tsx).
export const WALK_RADIUS_MM = 200

// The reset key: clears every opened opening so they animate shut.
const RESET_KEY = 'KeyR'

// The subset of the three camera a walk reads and writes, declared structurally so this
// module types the camera without importing three (rules.md rule 1).
export interface WalkCamera {
  position: { x: number; y: number; z: number; set(x: number, y: number, z: number): void }
  matrixWorld: { elements: ArrayLike<number> }
  updateWorldMatrix(updateParents: boolean, updateChildren: boolean): void
  lookAt(x: number, y: number, z: number): void
}

// Seeds a walk state from the camera's current eye-level position and heading so
// entering walk mode does not teleport the view. A camera looks down the negated
// third column of its world matrix; yaw and pitch come from that forward vector.
// The eye height is seeded on the active floor's elevation, not the ground-floor
// datum, so walking on an upper floor starts at that floor's eye level.
export function seedWalkState(camera: WalkCamera, floorElevationMm: number): WalkState {
  camera.updateWorldMatrix(true, false)
  const e = camera.matrixWorld.elements
  // The forward axis is elements [8, 9, 10] of the column-major matrixWorld (the
  // third column's XYZ), negated; default to facing -Z if any element is absent.
  const fx = e[8] ?? 0
  const fy = e[9] ?? 0
  const fz = e[10] ?? -1
  const length = Math.hypot(fx, fy, fz) || 1
  const forward = { x: -fx / length, y: -fy / length, z: -fz / length }
  return {
    position: {
      x: camera.position.x,
      y: floorElevationMm + WALK_EYE_HEIGHT_MM,
      z: camera.position.z,
    },
    yaw: Math.atan2(forward.x, -forward.z),
    pitch: Math.asin(Math.max(-1, Math.min(1, forward.y))),
  }
}

// The same pose with the eye on the given floor: its elevation plus the walk eye height.
// The plan position, yaw and pitch stay; the input pose is never changed.
export function walkStateOnFloor(state: WalkState, floorElevationMm: number): WalkState {
  return {
    ...state,
    position: { ...state.position, y: floorElevationMm + WALK_EYE_HEIGHT_MM },
  }
}

// Resumes the pose the last walk session left behind, so a view-mode switch or a
// detour through orbit puts the walker back where they stood instead of wherever the
// camera happens to sit now (ADR-0170). The pose is seated on the active floor, which
// may differ from the floor it was left on. With no pose to resume, the camera seeds
// the walk the way it always has.
export function resumedWalkState(
  saved: WalkState | null,
  camera: WalkCamera,
  floorElevationMm: number,
): WalkState {
  return saved === null
    ? seedWalkState(camera, floorElevationMm)
    : walkStateOnFloor(saved, floorElevationMm)
}

// The active floor's elevation, read from its scene-graph node; 0 when no floor
// node is present.
export function walkFloorElevationMm(graph: SceneGraph): number {
  const floorNode = graph.nodes.find((node) => node.kind === 'floor')
  return floorNode?.elevation ?? 0
}

export function emptyWalkInput(): WalkInput {
  return { forward: false, back: false, left: false, right: false, yawDelta: 0, pitchDelta: 0 }
}

export function initialWalkState(floorElevationMm: number): WalkState {
  return {
    position: { x: 0, y: floorElevationMm + WALK_EYE_HEIGHT_MM, z: 0 },
    yaw: 0,
    pitch: 0,
  }
}

// Whether the walker still has input to apply: a movement key held or a look delta waiting.
export function walkInputActive(input: WalkInput): boolean {
  const { forward, back, left, right, yawDelta, pitchDelta } = input
  return forward || back || left || right || yawDelta !== 0 || pitchDelta !== 0
}

// The refs a walk advances: the walker's pose and held input, plus the opening refs
// useOpeningMotion owns. A session starts them and the frame loop steps the same refs. The
// list of shown openings stays with the frame tick, so a session does not take it.
export interface WalkRefs extends Omit<OpeningMotionRefs, 'shownOpenings'> {
  state: RefObject<WalkState>
  input: RefObject<WalkInput>
}

// What a walk session needs from the live canvas: the camera it drives, the element it
// captures the pointer on, and the elevation of the floor being walked.
export interface WalkSessionHost {
  camera: WalkCamera
  domElement: HTMLElement
  floorElevationMm: number
  /** Asks the on-demand canvas to draw a frame after an input the idle view would not show. */
  requestFrame: () => void
}

export interface WalkSession extends WalkRefs, WalkSessionHost {
  onUserControl: () => void
  /** The pose a previous session left behind, or null when nobody has walked yet. */
  savedWalkPose: WalkState | null
  /** Reports the pose the walker ended on, so the next session can resume it. */
  onWalkPose: (pose: WalkState) => void
  /** Reports which doors stand open, so the store and the other view follow the walker at once. */
  onOpenDoors: (openParts: OpenParts) => void
}

function releaseMovement(input: WalkInput): void {
  for (const flag of MOVEMENT_KEYS.values()) input[flag] = false
}

// Whether a keydown is meant for something other than the walk: a field that takes letters, a
// shortcut, or a listener that has already used or claimed the key.
function belongsElsewhere(event: KeyboardEvent): boolean {
  const { metaKey, ctrlKey, altKey, target, defaultPrevented } = event
  return defaultPrevented || metaKey || ctrlKey || altKey || takesLetters(target)
}

// Opens or shuts the door or sash under the walker's gaze, and reports what stands open.
function interactWithFacedOpening(session: WalkSession): void {
  const { state, openings, interaction, openness, onUserControl, onOpenDoors } = session
  // Pass the live openness so the ray reaches an opening at its swung or slid
  // position, letting the walker close a door that is already open. The openings
  // are the active floor's and sit in that floor's own frame, so the eye goes in at
  // eye height above its floor, where the walker always stands.
  const toggled = interactFromWalk(
    walkStateOnFloor(state.current, FLOOR_DATUM_MM),
    openings.current,
    interaction.current,
    openness.current,
  )
  // A defense: the follow in useOpeningMotionRefs already drops parts the type lacks;
  // this covers a state that has not passed through it yet.
  interaction.current = {
    openParts: keepOpenPartsOfTypes(toggled.openParts, openings.current),
  }
  onOpenDoors(interaction.current.openParts)
  onUserControl()
}

// Builds the keydown and keyup handlers. Keydown ignores a key typed in a field
// that takes letters, pressed with Command, Control or Alt, or claimed by
// another listener; otherwise it routes the interact key to the opening under
// the walker's gaze and every other code to its movement flag. Keyup always
// clears the movement flag, wherever the focus is, so a key let go in a field
// does not stay down. The interact key acts once for each press, so the repeats
// of a held key change nothing. It takes no movement flag, so it never leaves a
// key stuck down. Both keys that change what stands open report the
// resulting open parts, so a session that ends after them can be resumed.
export function walkKeyHandlers(session: WalkSession): {
  onKeyDown: (event: KeyboardEvent) => void
  onKeyUp: (event: KeyboardEvent) => void
} {
  const { input, interaction, onUserControl, onOpenDoors } = session
  const onKeyDown = (event: KeyboardEvent) => {
    // A browser sends no release for a key let go while Command is held, so the walk stops here.
    if (SHORTCUT_MODIFIER_KEYS.has(event.key)) releaseMovement(input.current)
    if (belongsElsewhere(event)) return
    if (event.code === INTERACT_KEY) {
      if (!event.repeat) interactWithFacedOpening(session)
      return
    }
    if (event.code === RESET_KEY) {
      // The per-frame tick animates each opening shut from its current openness.
      interaction.current = emptyOpeningInteraction()
      onOpenDoors(interaction.current.openParts)
      onUserControl()
      return
    }
    const flag = MOVEMENT_KEYS.get(event.code)
    if (flag === undefined) return
    input.current[flag] = true
    onUserControl()
  }
  const onKeyUp = (event: KeyboardEvent) => {
    const flag = MOVEMENT_KEYS.get(event.code)
    if (flag !== undefined) input.current[flag] = false
  }
  return { onKeyDown, onKeyUp }
}

// A window that loses focus never sees the keyup, so the held input is dropped.
export function walkBlurHandler({ input }: WalkSession): () => void {
  return () => {
    input.current = emptyWalkInput()
  }
}

// The static collision inputs for the active floor: its walls and openings, the
// precomputed furniture and chimney perimeter segments, and the walker's radius. The per-frame
// step combines these with the live open-door set to build the collision world, so
// these need rebuild only when the scene graph or active floor changes.
export interface WalkCollisionInputs {
  walls: readonly WallSceneNode[]
  openings: readonly OpeningSceneNode[]
  solidSegments: WallSegment[]
  radius: number
  /** The active floor's elevation, in millimeters; 0 when no floor is active. */
  floorElevationMm: number
}

// The live inputs the per-frame walk step reads: the camera it drives, the collision
// inputs, the walk refs it advances, and the openings with any part open that collision reads.
export interface WalkFrameContext extends WalkRefs {
  camera: WalkCamera
  collisionInputs: WalkCollisionInputs
}

// Builds this frame's collision world from the static inputs and the open doors, pruned
// again here as a defense (the follow in useOpeningMotionRefs is the source): passable
// openings cut gaps in their host walls and solid footprints always block.
// passableDoorIds decides what counts as passable, which is open doors plus leafless
// doorways that have nothing to open; shut doors and windows stay solid. The walls come
// last, because a later segment corrects an earlier one: a piece or a stack near a wall
// must not push the walker through that wall.
function frameCollisionWorld(ctx: WalkFrameContext): WalkCollisionWorld {
  const { walls, openings, solidSegments, radius } = ctx.collisionInputs
  // A defense: covers a state the follow has not yet reached after a retype.
  const openParts = keepOpenPartsOfTypes(ctx.interaction.current.openParts, openings)
  const passable = passableDoorIds(openings, openOpeningIds(openParts))
  return {
    segments: [...solidSegments, ...wallSegmentsForWalk(walls, openings, passable)],
    radius,
  }
}

// Advances the walk one timestep: seats the walker on the active floor, steps the walk
// state against the collision world and drives the live camera to the new eye and look.
// Seating first keeps the eye on the active floor when the floor changes or its elevation
// is edited mid-walk. The look deltas are consumed so they do not re-apply. The openings
// swing in their own per-frame tick, which runs in both camera modes.
export function stepWalkFrame(ctx: WalkFrameContext, delta: number): void {
  const seated = walkStateOnFloor(ctx.state.current, ctx.collisionInputs.floorElevationMm)
  const next = advanceWalk(seated, ctx.input.current, delta, frameCollisionWorld(ctx))
  ctx.input.current.yawDelta = 0
  ctx.input.current.pitchDelta = 0
  ctx.state.current = next
  ctx.camera.position.set(next.position.x, next.position.y, next.position.z)
  const look = walkLookTarget(next)
  ctx.camera.lookAt(look.x, look.y, look.z)
}
