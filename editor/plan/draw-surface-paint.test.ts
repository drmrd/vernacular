import { describe, it, expect } from 'vitest'
import { drawPlan } from './draw-plan'
import { drawSurfacePaint } from './draw-surface-paint'
import type { SurfacePaintLayer } from './draw-surface-paint'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import type { DrawableOpening } from './draw-opening'
import { boxesAlongX, fillsOf, stripWallsOf, strokesOf, type Box } from './face-strip-test-support'
import { PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_SCALE } from './viewport'
import type { Viewport } from './viewport'
import {
  colorFromHex,
  effectiveWallThickness,
  patternTreatment,
  solidTreatment,
  tiledImageTreatment,
} from '../../core'
import type { AssetReference, OpeningSceneNode, SurfaceTreatment, WallSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

// A muted sage finish; colorFromHex normalizes so its srgbHex round-trips to the
// same lowercase hex, which is the value the painted strip's fill style carries.
const SAGE_HEX = '#9aa583'

// The base (first) color of the pattern finish; no other fixture color shares it.
const TERRACOTTA_HEX = '#b4593d'

// The brass accent of both the active-surface line and the highlighted-face mark.
const ACCENT_HEX = '#b5894a'

// The shared viewport: the world origin maps to the screen origin (no pan).
const VIEWPORT: Viewport = { scale: DEFAULT_PLAN_SCALE }

// The sample wall is 1000 mm along +x and 114 mm thick, so its faces lie at y = 57 and -57.
const FACE_MM = sampleWall.thickness / 2
// A finish reaches 4.25 px from its face and the highlight mark 7.25 px, as millimeters here.
const FINISH_REACH_MM = 4.25 / DEFAULT_PLAN_SCALE
const MARK_REACH_MM = 7.25 / DEFAULT_PLAN_SCALE

/** The finish strip over `from` to `to` beside the face at `faceY`. */
function finishStrip(faceY: number, from = 0, to = 1000): Box {
  return { from, to, near: faceY, far: faceY + Math.sign(faceY) * FINISH_REACH_MM }
}

/** The highlight mark over `from` to `to`, beyond the finish strip of the face at `faceY`. */
function highlightMark(faceY: number, from = 0, to = 1000): Box {
  const out = Math.sign(faceY)
  return { from, to, near: faceY + out * FINISH_REACH_MM, far: faceY + out * MARK_REACH_MM }
}

/** A treatment resolver that paints every wall face with the sage finish. */
const paintEveryFace = (): SurfaceTreatment => solidTreatment(colorFromHex(SAGE_HEX), 'matte')

const LAWN_TEXTURE: AssetReference = { scope: 'pack:starter@1.0.0', contentHash: 'hash-lawn' }

/** A treatment resolver that finishes every wall face with an image tinted sage. */
const imageEveryFace = (): SurfaceTreatment =>
  tiledImageTreatment(LAWN_TEXTURE, { tint: colorFromHex(SAGE_HEX) })

/** A treatment resolver that finishes every wall face with a pattern whose base color is terracotta. */
const patternEveryFace = (): SurfaceTreatment =>
  patternTreatment('herringbone', 300, [colorFromHex(TERRACOTTA_HEX), colorFromHex(SAGE_HEX)])

/** A treatment resolver that leaves every wall face unpainted. */
const paintNothing = (): undefined => undefined

/** The single-wall layer the cases share; each case overrides what differs. */
function drawn(overrides: Partial<SurfacePaintLayer> = {}) {
  const recorder = recordingContext()
  drawSurfacePaint(recorder.ctx, {
    walls: [sampleWall],
    stripWalls: stripWallsOf([sampleWall]),
    treatmentForFace: paintNothing,
    activeSurface: null,
    viewport: VIEWPORT,
    ...overrides,
  })
  return recorder
}

const boxesIn = (recorder: ReturnType<typeof recordingContext>, style: string): Box[] =>
  boxesAlongX(fillsOf(recorder, style, VIEWPORT))

const face = (side: 'left' | 'right') => ({ kind: 'wall-face', wallId: 'a', side }) as const

describe('drawSurfacePaint', () => {
  it.each([
    ['a solid finish', paintEveryFace, SAGE_HEX],
    ['an image finish, in its tint', imageEveryFace, SAGE_HEX],
    ['a pattern finish, in its base color', patternEveryFace, TERRACOTTA_HEX],
  ])('fills a strip beside each face for %s', (_, treatmentForFace, color) => {
    const recorder = drawn({ treatmentForFace })

    expect(boxesIn(recorder, color)).toEqual([finishStrip(-FACE_MM), finishStrip(FACE_MM)])
  })

  it('draws nothing for a wall whose faces are all unpainted', () => {
    expect(drawn().paintedPaths).toHaveLength(0)
  })

  it('adds a highlight stroke for the active surface that an unpainted plan otherwise lacks', () => {
    const withHighlight = drawn({ activeSurface: face('left') })
    const both = drawn({ treatmentForFace: paintEveryFace, activeSurface: face('left') })

    expect(drawn().paintedPaths).toHaveLength(0)
    expect(withHighlight.paintedPaths.length).toBeGreaterThan(0)
    // The finish is a fill, so the only stroke left is the line along the wall.
    expect(both.strokes.map((stroke) => stroke.style)).toEqual([ACCENT_HEX])
    expect(boxesIn(both, SAGE_HEX)).toEqual([finishStrip(-FACE_MM), finishStrip(FACE_MM)])
  })

  it.each([
    ['left', FACE_MM],
    ['right', -FACE_MM],
  ] as const)('marks the highlighted surface beside the %s face only', (side, faceY) => {
    const recorder = drawn({ highlightedSurface: face(side) })

    expect(boxesIn(recorder, ACCENT_HEX)).toEqual([highlightMark(faceY)])
  })

  it('draws no face highlight mark when no surface is highlighted', () => {
    for (const recorder of [drawn(), drawn({ highlightedSurface: null })]) {
      expect(boxesIn(recorder, ACCENT_HEX)).toEqual([])
    }
  })
})

describe('drawSurfacePaint line weights', () => {
  // Pinned as bare numbers rather than ink-table expressions: these cases exist to
  // catch a width moving, and restating the derivation would make them tautologies.
  it('shows three pixels of a painted face beside the ink of its face line', () => {
    const [strip] = boxesIn(drawn({ treatmentForFace: paintEveryFace }), SAGE_HEX)

    const widthPx = Math.abs((strip?.far ?? 0) - (strip?.near ?? 0)) * VIEWPORT.scale

    expect(widthPx - PLAN_INK_WIDTH.cut / 2).toBeCloseTo(3)
  })

  it('strokes the active-surface accent centerline at two pixels', () => {
    expect(drawn({ activeSurface: face('left') }).ctx.lineWidth).toBe(2)
  })

  it('marks the highlighted face with three pixels of brass beyond the finish strip', () => {
    const recorder = drawn({
      treatmentForFace: paintEveryFace,
      highlightedSurface: face('left'),
    })

    const [mark] = boxesIn(recorder, ACCENT_HEX)

    expect(mark?.near).toBe(boxesIn(recorder, SAGE_HEX)[1]?.far)
    expect(((mark?.far ?? 0) - (mark?.near ?? 0)) * VIEWPORT.scale).toBeCloseTo(3)
  })
})

function planOf(
  walls: WallSceneNode[],
  surfacePaint: Partial<SurfacePaintLayer>,
  openings: DrawableOpening[] = [],
) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls,
    openings,
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set(),
    surfacePaint: { treatmentForFace: paintNothing, activeSurface: null, ...surfacePaint },
  })
  return recorder
}

describe('drawSurfacePaint construction-profile thickness', () => {
  // The strip keys on the assembly total the drawn face lines use (ADR-0160, issue
  // #414), not on the wall's raw thickness, which would put it inside the poche.
  it('starts a painted strip at half the resolved assembly thickness of a wall with a profile', () => {
    const masonry: WallSceneNode = { ...sampleWall, constructionProfile: 'solid-masonry-brick' }
    const faceMm = effectiveWallThickness(masonry) / 2

    const recorder = planOf([masonry], { treatmentForFace: paintEveryFace })

    expect(boxesIn(recorder, SAGE_HEX)).toEqual([finishStrip(-faceMm), finishStrip(faceMm)])
  })
})

// A wall a doorway stands in has no face there to finish, so the painted strips
// stop at the jambs the poche and face lines already stop at (ADR-0160 decision 4).
describe('drawSurfacePaint at openings', () => {
  // A cased opening clearing the middle 400 mm of the sample wall, leaving a stub
  // of standing wall at each end. hostWallId is the RAW wall id.
  // prettier-ignore
  const node: OpeningSceneNode = sceneNode<OpeningSceneNode>({
    id: 'opening:a', kind: 'opening', floorId: 'g', type: 'cased-opening',
    center: { x: 500, y: 0 }, along: { x: 1, y: 0 }, normal: { x: 0, y: 1 },
    width: 400, height: 2032, sillHeight: 0, hostThickness: 114,
    orientation: { hinge: 'start', facing: 'positive' }, hostWallId: 'a',
  })
  const doorway: DrawableOpening = {
    node,
    symbol: 'cased-opening',
    double: false,
    selected: false,
  }
  const planWithDoorway = (surfacePaint: Partial<SurfacePaintLayer>) =>
    planOf([sampleWall], surfacePaint, [doorway])

  it('breaks a painted face strip at each jamb, leaving one for each standing stretch', () => {
    const recorder = planWithDoorway({ treatmentForFace: paintEveryFace })

    expect(boxesIn(recorder, SAGE_HEX)).toEqual([
      finishStrip(-FACE_MM, 0, 300),
      finishStrip(-FACE_MM, 700, 1000),
      finishStrip(FACE_MM, 0, 300),
      finishStrip(FACE_MM, 700, 1000),
    ])
  })

  it('stops running a finish across the doorway once the opening paints over nothing', () => {
    const strips = boxesIn(planWithDoorway({ treatmentForFace: paintEveryFace }), SAGE_HEX)

    expect(strips.length).toBeGreaterThan(0)
    expect(strips.filter((strip) => strip.from < 700 && strip.to > 300)).toEqual([])
  })

  it('breaks the highlighted face mark at the same jambs', () => {
    const recorder = planWithDoorway({ highlightedSurface: face('left') })

    // The highlight marks a face, so it stops where the face does.
    expect(boxesIn(recorder, ACCENT_HEX)).toEqual([
      highlightMark(FACE_MM, 0, 300),
      highlightMark(FACE_MM, 700, 1000),
    ])
  })

  it('keeps the active-surface accent running the full wall a doorway sits in', () => {
    const recorder = planWithDoorway({ activeSurface: face('left') })

    // The accent runs the centerline to say which wall is being painted, and a wall
    // with a door in it is still one wall. It is not ink on a face, so it is not cut.
    expect(boxesAlongX(strokesOf(recorder, ACCENT_HEX, VIEWPORT))).toEqual([
      { from: 0, to: 1000, near: 0, far: 0 },
    ])
  })
})
