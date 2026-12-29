import type { Page } from '@playwright/test'
import { bayFacets, type Bay, type Point } from '../../core'
import { HOUSE_DEPTH_MM, HOUSE_WIDTH_MM, WALL_THICKNESS_MM } from './canted-bay-sample'

const SOUTH_WALL = { start: { x: 0, y: 0 }, end: { x: HOUSE_WIDTH_MM, y: 0 } }
/** Far enough from the bay that no facet reaches the point. */
const BESIDE_THE_BAY_MM = 300
/** Between a corner of the bay and the window of a facet. In a bow window about 25 mm are left. */
const IN_THE_JAMB_MM = 15

/** Where the walls of an exported house with a bay are filled. */
export interface BayHouseWallInk {
  /** The centerline of the south wall on each side of the bay and in the middle of it. */
  readonly southWall: { before: boolean; acrossTheBay: boolean; after: boolean }
  /** For each facet, whether the wall stands on both sides of its window. */
  readonly facets: boolean[]
}

/** The points in both jambs of each facet, on the centerline of the facet. */
function jambPoints(bay: Bay): Point[] {
  return bayFacets(bay, SOUTH_WALL).flatMap(({ start, end }) => {
    const share = IN_THE_JAMB_MM / Math.hypot(end.x - start.x, end.y - start.y)
    const between = (t: number): Point => ({
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
    })
    return [between(share), between(1 - share)]
  })
}

/**
 * Whether the filled path of the walls covers each point of the plan. The north and west walls
 * bound the path at the top and on the left, which gives the place of the plan in the file.
 */
async function wallInkAt(page: Page, exported: string, points: Point[]): Promise<boolean[]> {
  const half = WALL_THICKNESS_MM / 2
  const topLeft = { x: -half, y: HOUSE_DEPTH_MM + half }
  return page.evaluate(
    ({ text, points, topLeft }) => {
      const parsed = new DOMParser().parseFromString(text, 'image/svg+xml')
      const svg = document.importNode(parsed.documentElement, true) as unknown as SVGSVGElement
      // A browser measures only a path that stands in the page.
      document.body.append(svg)
      const walls = svg.querySelector<SVGPathElement>('[data-layer="walls"] path[data-floor-id]')!
      const box = walls.getBBox()
      const covered = points.map(({ x, y }) => {
        const point = svg.createSVGPoint()
        point.x = box.x + x - topLeft.x
        point.y = box.y + topLeft.y - y
        return walls.isPointInFill(point)
      })
      svg.remove()
      return covered
    },
    { text: exported, points, topLeft },
  )
}

/** Reads the ink of the walls of a house from `bayHouseProjectBytes` with this bay. */
export async function bayHouseWallInk(
  page: Page,
  exported: string,
  bay: Bay,
): Promise<BayHouseWallInk> {
  const reach = bay.width / 2 + BESIDE_THE_BAY_MM
  const alongSouth = [bay.position - reach, bay.position, bay.position + reach]
  const [before, acrossTheBay, after, ...jambs] = await wallInkAt(page, exported, [
    ...alongSouth.map((x) => ({ x, y: 0 })),
    ...jambPoints(bay),
  ])
  return {
    southWall: { before: before!, acrossTheBay: acrossTheBay!, after: after! },
    facets: jambs.flatMap((atStart, index) =>
      index % 2 === 0 ? [atStart && jambs[index + 1]!] : [],
    ),
  }
}
