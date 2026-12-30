// Test-only support for the suites of the areas in the wall inspector.
import { act, screen } from '@testing-library/react'
import {
  addFinishRegion,
  createEmptyProject,
  createFloor,
  createWall,
  DEFAULT_WALL_THICKNESS_MM,
  type FinishRegion,
  type Point,
  type Project,
  type SurfaceRef,
} from '../../../core'
import { wainscotParts } from '../../../core/commands/testing/finish-region-fixture'
import { roomNodeAt } from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import type { EditorSession } from '../../../session'
import { scopeOption } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { renderInspectorOn } from '../../shell/inspector-test-support'
import { click } from '../room/room-inspector-areas-test-support'

export const AN_AREA = 'An area'
const OUTSIDE = { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID }

/**
 * One room with 4000 mm between the inner faces of its east and west walls. A south wall that runs
 * east has the room on its left, and one that runs west has it on its right.
 */
export function roomWithAFourMeterSouthWall(runs: 'east' | 'west'): Project {
  const faceLength = 4000
  const width = faceLength + DEFAULT_WALL_THICKNESS_MM
  const depth = 3000
  const southWest = { x: 0, y: 0 }
  const southEast = { x: width, y: 0 }
  const northEast = { x: width, y: depth }
  const northWest = { x: 0, y: depth }
  const [start, end] = runs === 'east' ? [southWest, southEast] : [southEast, southWest]
  const walls = [
    createWall(start, end, { id: 'south' }),
    createWall(southEast, northEast, { id: 'east' }),
    createWall(northEast, northWest, { id: 'north' }),
    createWall(northWest, southWest, { id: 'west' }),
  ]
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  return { ...project, floors: [createFloor('G', { id: GROUND_FLOOR_ID, walls })] }
}

/** Adds an area with a wainscot to the room at the point, or to the outside of the ground story. */
export function seedArea(session: EditorSession, name: string, at: Point | 'outside'): void {
  const target =
    at === 'outside'
      ? OUTSIDE
      : { kind: 'room' as const, room: roomNodeAt(session.getProject(), at) }
  const id = name.toLowerCase().replaceAll(' ', '-')
  session.dispatch(addFinishRegion({ id, name, parts: wainscotParts(), target }))
}

export function seededRegion(session: EditorSession, name: string): FinishRegion {
  const region = session.getProject().finishRegions?.find((each) => each.name === name)
  if (region === undefined) throw new Error(`expected an area named ${name}`)
  return region
}

/** The inspector over a live session, with the paint target following the selection. */
export function renderWalls(project: Project) {
  const rendered = renderInspectorOn(project, { followsPaintTarget: true })
  const selectWall = (wallId: string, clicked?: SurfaceRef): void => {
    act(() => {
      if (clicked !== undefined) rendered.surfaceSelection.select(clicked)
      rendered.selection.select(elementRefOf(`wall:${wallId}`))
    })
  }
  return { ...rendered, selectWall }
}

export async function chooseAnArea(): Promise<void> {
  await click(scopeOption(AN_AREA))
}

/** The names of the shapes that "Add an area" offers, without their descriptions. */
export async function offeredShapes(labels: readonly string[]): Promise<string[]> {
  await click(screen.getByRole('button', { name: 'Add an area' }))
  return screen.getAllByRole('menuitem').map((item) => {
    const text = item.textContent ?? ''
    return labels.find((label) => text.startsWith(label)) ?? text
  })
}

export async function addShape(label: string): Promise<void> {
  await click(screen.getByRole('button', { name: 'Add an area' }))
  await click(screen.getByRole('menuitem', { name: new RegExp(`^${label}`) }))
}

export function newestRegion(session: EditorSession): FinishRegion {
  const region = session.getProject().finishRegions?.at(-1)
  if (region === undefined) throw new Error('expected an area')
  return region
}

/** The walls that the band of an area names, each with its side, in the order of their ids. */
export function facesOfBand({ parts }: FinishRegion): string[] {
  const [part] = parts
  if (part?.kind !== 'band' || part.run.kind !== 'faces') {
    throw new Error('expected a band on listed walls')
  }
  return part.run.spans.map(({ wallId, side }) => `${wallId} ${side}`).sort()
}
