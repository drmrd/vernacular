import {
  DEFAULT_METRIC_PREFERENCES,
  deriveSceneGraph,
  formatArea,
  pointInPolygon,
  type Chimney,
  type Point,
  type RoomSceneNode,
  type Wall,
} from '../../core'
import { regionsArea } from '../../core/geometry/region-difference'
import { floorWithWalls, GROUND, projectOf, roomAt } from '../../core/scene/room-cut-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { LABEL_FONT_SIZE_PX } from './label-constants'
import { labelBox } from './room-label'
import { screenToWorld, type ScreenPoint, type Viewport } from './viewport'

/** How far the name stands above the anchor of a two-line label, and the area below it. */
export const LINE_OFFSET_PX = 7

const SAMPLES_ACROSS = 24
const SAMPLES_DOWN = 4
const TOUCH_ALLOWANCE_PX = 0.01

/** The room around `probe` on a ground floor with these walls and stacks. */
export function roomWithin(walls: Wall[], stacks: readonly Chimney[], probe: Point): RoomSceneNode {
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return roomAt(deriveSceneGraph(project), GROUND, probe)
}

/** The text calls that the plan makes for the label of one room. */
export function paintedLines(room: RoomSceneNode, viewport: Viewport) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [],
    rooms: [room],
    viewport,
    width: 800,
    height: 600,
    selectedIds: new Set<string>(),
    roomLabels: { preferences: DEFAULT_METRIC_PREFERENCES },
  })
  return recorder.texts
}

/** Inside the wall faces, outside every void, and off every stack. */
function isOnFloor(screen: ScreenPoint, room: RoomSceneNode, viewport: Viewport): boolean {
  const point = screenToWorld(screen, viewport)
  const regions = room.cut?.clear ?? [{ outline: room.clearPolygon, holes: room.holes ?? [] }]
  return regions.some(
    (region) =>
      pointInPolygon(point, region.outline) &&
      !region.holes.some((hole) => pointInPolygon(point, hole)),
  )
}

function samplesOfTextBox(text: string, center: ScreenPoint): ScreenPoint[] {
  const { min, max } = labelBox(text, center, { sizePx: LABEL_FONT_SIZE_PX })
  const width = max.x - min.x - 2 * TOUCH_ALLOWANCE_PX
  const height = max.y - min.y - 2 * TOUCH_ALLOWANCE_PX
  return Array.from({ length: SAMPLES_ACROSS + 1 }, (_, across) =>
    Array.from({ length: SAMPLES_DOWN + 1 }, (_, down) => ({
      x: min.x + TOUCH_ALLOWANCE_PX + (width * across) / SAMPLES_ACROSS,
      y: min.y + TOUCH_ALLOWANCE_PX + (height * down) / SAMPLES_DOWN,
    })),
  ).flat()
}

/** The painted lines whose text box leaves the floor of the room, each with the zoom. */
export function linesOffTheFloor(room: RoomSceneNode, viewport: Viewport): string[] {
  return paintedLines(room, viewport)
    .filter(({ text, x, y }) =>
      samplesOfTextBox(text, { x, y }).some((sample) => !isOnFloor(sample, room, viewport)),
    )
    .map(({ text }) => `${text} at scale ${viewport.scale}`)
}

/** The area line of the room's label under metric preferences. */
export function areaTextOf(room: RoomSceneNode): string {
  const area = room.cut === undefined ? room.area : regionsArea(room.cut.clear)
  return formatArea(area, DEFAULT_METRIC_PREFERENCES)
}
