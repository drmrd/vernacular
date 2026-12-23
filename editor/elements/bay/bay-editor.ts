import { BAY_KIND_ID, bayFaceMeasures, formatAdaptiveLength, midpoint } from '../../../core'
import type { BaySceneNode, Point } from '../../../core'
import type { PreviewSegment } from '../../plan/draw-plan'
import type { ElementEditor } from '../element-editor'
import { BayInspector } from './bay-inspector'
import { bayMeasureFace } from './bay-measure-face-store'
import { bayTool } from './bay-tool'

/** The middle of the front, or of the stretch on the wall for a bay that is set aside. */
function middleOf(outline: readonly Point[]): Point {
  const half = outline.length / 2
  return midpoint(outline[Math.ceil(half) - 1] as Point, outline[Math.floor(half)] as Point)
}

function closedLoop(corners: readonly Point[]): PreviewSegment[] {
  return corners.map((start, index) => ({
    start,
    end: corners[(index + 1) % corners.length] as Point,
  }))
}

export const bayEditor: ElementEditor<BaySceneNode> = {
  kind: BAY_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: BayInspector,
  tool: bayTool,
  measure: ({ values, hostThickness }, preferences) => {
    const { width, depth } = bayFaceMeasures(values, hostThickness, bayMeasureFace())
    const [wide, deep] = [width, depth].map((length) => formatAdaptiveLength(length, preferences))
    return `, ${wide} wide, ${deep} deep`
  },
  anchor: ({ outline }) => middleOf(outline),
  moveGhost: ({ outline }) => closedLoop(outline),
}
