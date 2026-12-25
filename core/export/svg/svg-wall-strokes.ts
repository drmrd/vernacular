import { wallFaceGeometry } from '../../geometry/wall-face'
import type { WallFaceRun, WallFaceStretch } from '../../geometry/wall-face'
import { pathEnd, pathStart } from '../../geometry/wall-path'
import type { WallPath } from '../../geometry/wall-path'
import type { Point } from '../../model/types'
import { effectiveWallThickness } from '../../scene/construction-profile'
import type { OpeningSceneNode, WallSceneNode } from '../../scene/scene-graph'
import { svgElement, svgLine } from './svg-document'
import { SVG_PLAN_PALETTE } from './svg-plan-palette'
import type { SvgView } from './svg-view'
import { wallOpeningGaps } from './svg-wall-gaps'
import type { PathedWall } from './svg-wall-gaps'

/**
 * One `<line>` per stretch of `wall`'s centerline left standing by its openings,
 * in order from the wall's start. A cut stretch is followed by a disc at the end
 * of the wall it reaches.
 */
export function wallStrokeLines(
  wall: WallSceneNode,
  openings: readonly OpeningSceneNode[],
  view: SvgView,
): string[] {
  const pathed: PathedWall = { node: wall, path: wall.path }
  const stretches = wallFaceGeometry(wallCenterlineRun(pathed, openings))
  return stretches.flatMap((stretch) => wallStretchStrokes(pathed, stretch, view))
}

/**
 * `wall` as a `wallFaceGeometry` run whose two faces are the centerline itself.
 * The exported wall symbol is a stroked centerline rather than a poche between two
 * drawn faces, so every corner collapses to the wall's own start or end; each
 * returned stretch then carries the centerline sub-segment the `<line>` needs as
 * `plusFace`.
 */
function wallCenterlineRun(wall: PathedWall, openings: readonly OpeningSceneNode[]): WallFaceRun {
  const { path } = wall
  const start = pathStart(path)
  const end = pathEnd(path)
  return {
    start,
    end,
    corners: {
      aPlus: start,
      aMinus: start,
      bPlus: end,
      bMinus: end,
    },
    gaps: wallOpeningGaps(wall, openings),
  }
}

/**
 * The projected `<line>` of a wall stretch. A stretch that no opening cuts has round
 * caps, which fill the corners at both ends of the wall. A cut stretch is square at
 * the jamb, so a disc fills the corner at the wall's own end instead.
 */
function wallStretchStrokes(
  { node, path }: PathedWall,
  stretch: WallFaceStretch,
  view: SvgView,
): string[] {
  const [from, to] = stretch.plusFace
  const start = view.project(from)
  const end = view.project(to)
  const wallEnds = reachedWallEnds(path, from, to)
  const isUncut = wallEnds.length === stretch.plusFace.length
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  const line = svgLine({
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    attributes: {
      stroke: SVG_PLAN_PALETTE.wall,
      'stroke-width': effectiveWallThickness(node),
      'stroke-linecap': isUncut ? 'round' : 'butt',
      // node.id already carries the `wall:` scene-node prefix (see scene-graph).
      'data-node-id': node.id,
    },
  })
  /* eslint-enable @typescript-eslint/naming-convention */
  return isUncut ? [line] : [line, ...wallEnds.map((wallEnd) => wallEndDisc(node, wallEnd, view))]
}

/** A disc as wide as the wall, centered on one of the wall's own ends. */
function wallEndDisc(node: WallSceneNode, wallEnd: Point, view: SvgView): string {
  const center = view.project(wallEnd)
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgElement('circle', {
    cx: center.x,
    cy: center.y,
    r: effectiveWallThickness(node) / 2,
    fill: SVG_PLAN_PALETTE.wall,
    'data-node-id': node.id,
  })
  /* eslint-enable @typescript-eslint/naming-convention */
}

/**
 * The ends of the wall that the stretch between `from` and `to` still reaches, rather
 * than being bounded by a cut. `wallFaceGeometry` passes the run's own corners through
 * untouched at its ends, so exact coordinate equality is the right test and no epsilon
 * is needed.
 */
function reachedWallEnds(path: WallPath, from: Point, to: Point): Point[] {
  return [
    ...(pointsEqual(from, pathStart(path)) ? [from] : []),
    ...(pointsEqual(to, pathEnd(path)) ? [to] : []),
  ]
}

/** Exact coordinate equality. */
function pointsEqual(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}
