import { cornersOf } from '../geometry/convex-loop-rules'
import { convexParts } from '../geometry/convex-parts'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { beamBottomUnder } from './porch-dimensions'
import type { PorchLevels } from './porch-levels'
import { porchEdgeStations } from './porch-stations'

/** The beam along one open edge, carrying the roof plate above the columns. */
export interface PorchBeam {
  edgeId: string
  from: Point
  to: Point
  /** The beam is as wide as the columns it rests on. */
  width: number
  bottom: number
  top: number
}

/** The underside of the porch roof, flat at the plate height. */
export interface PorchCeiling {
  outline: Point[]
  /** Convex, counterclockwise parts that tile the outline once. */
  parts: Point[][]
  height: number
}

/** One beam for each open edge, in outline order. None without supports. */
export function porchBeams(porch: Porch, levels: PorchLevels): PorchBeam[] {
  const { supports } = porch
  if (supports === undefined) return []
  const bottom = beamBottomUnder(levels.plateHeight)
  return porchEdgeStations(porch).map(({ edgeId, stations }) => ({
    edgeId,
    from: stations[0]!,
    to: stations[stations.length - 1]!,
    width: supports.columnWidth,
    bottom,
    top: levels.plateHeight,
  }))
}

/** The ceiling under the roof of a porch. Absent without a roof. */
export function porchCeiling(porch: Porch, levels: PorchLevels): PorchCeiling | undefined {
  if (porch.roof === undefined) return undefined
  const outline = cornersOf(porch.outline)
  return { outline, parts: convexParts(outline), height: levels.plateHeight }
}
