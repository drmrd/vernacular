import { createEmptyProject, createFloor, createWall, encodeDocument, type Bay } from '../../core'
import { sampleBay } from '../../core/bay/bay-test-support'

export const HOUSE_WIDTH_MM = 8000
export const HOUSE_DEPTH_MM = 6000
export const WALL_THICKNESS_MM = 150
const HEAD_HEIGHT_MM = 2200

/** The bytes of `vernacular.json` for an invented one-story house with this bay on its south wall. */
export function bayHouseProjectBytes(name: string, bay: Bay): number[] {
  const corners = [
    { x: 0, y: 0 },
    { x: HOUSE_WIDTH_MM, y: 0 },
    { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM },
    { x: 0, y: HOUSE_DEPTH_MM },
  ]
  const ids = ['south', 'east', 'north', 'west']
  const walls = corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, {
      id: ids[index]!,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const project = createEmptyProject({
    name,
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', { id: 'ground', walls, defaultCeilingHeight: 2700 })
  const planted = { ...project, floors: [{ ...floor, bays: [bay] }] }
  return [...encodeDocument(planted, undefined).bytes]
}

/** The canted bay on the south wall of `cantedBayProjectBytes`. */
export const CANTED_BAY = sampleBay({ side: 'negative', headHeight: HEAD_HEIGHT_MM })

/** The bytes of `vernacular.json` for an invented one-story house with a canted bay on its south wall. */
export function cantedBayProjectBytes(): number[] {
  return bayHouseProjectBytes('Canted bay house', CANTED_BAY)
}
