import {
  exteriorRegionRef,
  indoorFaceStartSurface,
  storyExteriorRef,
  surfaceKey,
  type DrawnIndoorFace,
  type SurfaceRef,
} from '../../core'
import type { IndoorWall } from './indoor-wall'
import type { OutdoorWall } from './outdoor-wall'

/** One choice of the "Wall face" switch. */
export interface WallFaceOption {
  readonly value: string
  readonly label: string
  readonly side: 'left' | 'right'
  /** The part of the wall that the option stands for. The value is its key. */
  readonly face: SurfaceRef
  /** The surface that the option makes active: for Outside on a story with no cladding, that of the
   *  story, and for a letter toward a room, the one that its first stretch starts on. */
  readonly surface: SurfaceRef
  /** Present on an Outside option alone. */
  readonly outdoor?: OutdoorWall
  /** The stretches of the side toward rooms. Present on a letter alone. */
  readonly stretches?: readonly DrawnIndoorFace[]
}

export type WallFaceOptions = readonly [WallFaceOption, ...WallFaceOption[]]

// The inspector labels the sides A and B rather than the model's left and right, so the chips
// read as plan annotations and not as implementation detail.
const SIDES = [
  { side: 'left', letter: 'A' },
  { side: 'right', letter: 'B' },
] as const

type LetteredSide = (typeof SIDES)[number]

function letterOption(
  wallId: string,
  { side, letter }: LetteredSide,
  indoor: IndoorWall | undefined,
): WallFaceOption {
  const face: SurfaceRef = { kind: 'wall-face', wallId, side }
  const stretches = indoor?.faces.filter((stretch) => stretch.side === side) ?? []
  const [first] = stretches
  const surface = first ? indoorFaceStartSurface(first, indoor?.story.paint) : face
  return { value: surfaceKey(face), label: letter, side, face, surface, stretches }
}

function outsideOptions(wallId: string, outdoor: OutdoorWall | undefined): WallFaceOption[] {
  if (outdoor === undefined) return []
  const sides = SIDES.filter(({ side }) => outdoor.extents[side] !== 'none')
  return sides.map(({ side, letter }) => {
    const region = exteriorRegionRef(wallId, side)
    const surface: SurfaceRef = outdoor.story.hasCladding
      ? region
      : storyExteriorRef(outdoor.floorId)
    const label = sides.length === 1 ? 'Outside' : `Outside ${letter}`
    return { value: surfaceKey(region), label, side, face: region, surface, outdoor }
  })
}

/** Outside for each side in the weather, then the letter of each side that is not all outdoors. */
export function wallFaceOptions(
  wallId: string,
  outdoor: OutdoorWall | undefined,
  indoor?: IndoorWall,
): WallFaceOptions {
  const letters = SIDES.filter(({ side }) => outdoor?.extents[side] !== 'whole')
  // A side that has no letter is all outdoors, so it has an Outside option.
  return [
    ...outsideOptions(wallId, outdoor),
    ...letters.map((lettered) => letterOption(wallId, lettered, indoor)),
  ] as [WallFaceOption, ...WallFaceOption[]]
}

/** The option of a side: Outside when the side has it, else its letter. */
export function optionOfSide(
  options: readonly WallFaceOption[],
  side: 'left' | 'right' | undefined,
): WallFaceOption | undefined {
  return options.find((option) => option.side === side)
}

/** The side that a surface is on, or undefined when it is no face of this wall. */
export function sideOnWall(
  surface: SurfaceRef | null,
  wallId: string,
): 'left' | 'right' | undefined {
  return surface?.kind === 'wall-face' && surface.wallId === wallId ? surface.side : undefined
}

/** The line that says what the options of the switch stand for. */
export function wallFaceHint(options: WallFaceOptions): string {
  const outsideCount = options.filter((option) => option.outdoor !== undefined).length
  if (outsideCount === 0) return "A and B are the wall's two paintable faces."
  if (outsideCount === options.length) {
    return 'Outside A and Outside B are the two faces of the wall, both in the weather.'
  }
  return 'Outside is the face in the weather. A letter stands for a whole side of the wall.'
}
