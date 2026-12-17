import { Minus } from '@phosphor-icons/react'
import {
  WALL_KIND_ID,
  distance,
  formatAdaptiveLength,
  midpoint,
  pathEnd,
  pathStart,
} from '../../../core'
import type { WallSceneNode } from '../../../core'
import type { PreviewSegment } from '../../plan/draw-plan'
import type { ElementEditor } from '../element-editor'
import { WallInspector } from './wall-inspector'

/** The straight segment from the start of the wall to its end, which a curved wall is read by. */
function chord(wall: WallSceneNode): PreviewSegment {
  return { start: pathStart(wall.path), end: pathEnd(wall.path) }
}

export const wallEditor: ElementEditor<WallSceneNode> = {
  kind: WALL_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: WallInspector,
  measure: (wall, preferences) => {
    const { start, end } = chord(wall)
    return `, ${formatAdaptiveLength(distance(start, end), preferences)}`
  },
  anchor: (wall) => {
    const { start, end } = chord(wall)
    return midpoint(start, end)
  },
  moveGhost: (wall) => [chord(wall)],
  tool: {
    id: 'draw-wall',
    label: 'Wall',
    icon: Minus,
    cursor: 'crosshair',
    chip: { section: 'draw', order: 0 },
  },
}
