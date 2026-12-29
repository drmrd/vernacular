// Test-only support for the diagram of a face in the wall inspector. The room has a south wall of
// 4000 mm between the inner corners under a ceiling of 2400 mm, which is the face of the pointer
// helpers of the diagram tests.
import { act, screen } from '@testing-library/react'
import {
  createOpening,
  DEFAULT_METRIC_PREFERENCES,
  formatLength,
  lengthFormatOptions,
  type FinishRegionPart,
  type Opening,
  type Point,
  type Project,
} from '../../../core'
import type { EditorSession } from '../../../session'
import { typingUser } from '../../plan/live-field-test-support'
import {
  addShape,
  chooseAnArea,
  newestRegion,
  renderWalls,
  roomWithAFourMeterSouthWall,
} from './wall-inspector-areas-test-support'

export type Side = 'left' | 'right'

const CEILING_MM = 2400

/** A window of 1200 mm in height over a sill at 900 mm, with its center along its wall. */
export function windowOn(wallId: string, position: number, width: number): Opening {
  const window = createOpening({ type: 'double-hung-window', hostWallId: wallId, position })
  return { ...window, width, height: 1200, sillHeight: 900 }
}

/** The room whose south wall has the room on the given side, with these windows. */
function house(side: Side, openings: Opening[]): Project {
  const project = roomWithAFourMeterSouthWall(side === 'left' ? 'east' : 'west')
  const floors = project.floors.map((floor) => ({
    ...floor,
    defaultCeilingHeight: CEILING_MM,
    openings,
  }))
  return { ...project, floors }
}

/** The south wall clicked on the face of the side, with "An area" chosen. */
export async function onTheSouthWall(side: Side, openings: Opening[] = [], clicked: Side = side) {
  const rendered = renderWalls(house(side, openings))
  rendered.selectWall('south', { kind: 'wall-face', wallId: 'south', side: clicked })
  await chooseAnArea()
  return rendered
}

/** The south wall clicked on its face toward the room, with a new area of the shape. */
export async function withShape(shape: string, side: Side = 'left', openings: Opening[] = []) {
  const rendered = await onTheSouthWall(side, openings)
  await addShape(shape)
  return rendered
}

export const diagram = (): HTMLElement =>
  screen.getByRole('application', { name: 'Diagram of the wall face' })

/** The box around one layer of the drawing, in face millimeters down from the top left. */
export function drawnBox(layer: 'openings' | 'others') {
  const path = diagram().querySelector(`.face-diagram__${layer}`)?.getAttribute('d') ?? ''
  const numbers = (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  const xs = numbers.filter((_, index) => index % 2 === 0)
  const ys = numbers.filter((_, index) => index % 2 === 1)
  return {
    left: Math.round(Math.min(...xs)),
    right: Math.round(Math.max(...xs)),
    top: Math.round(Math.min(...ys)),
    bottom: Math.round(Math.max(...ys)),
  }
}

/** The handle of a corner by what it reads: its number and its place on the drawing. */
export function cornerAt(number: number, of: number, { x, y }: Point): HTMLElement {
  const length = (mm: number) => formatLength(mm, lengthFormatOptions(DEFAULT_METRIC_PREFERENCES))
  const place = `${length(x)} from the left, ${length(y)} above the floor`
  return screen.getByRole('button', { name: `Corner ${number} of ${of}, ${place}` })
}

export async function keyOn(handle: HTMLElement, keys: string): Promise<void> {
  act(() => handle.focus())
  await typingUser().keyboard(keys)
}

export function onlyPart(session: EditorSession): FinishRegionPart {
  const [part, ...more] = newestRegion(session).parts
  if (part === undefined || more.length > 0) throw new Error('expected one part')
  return part
}

export function undo(session: EditorSession): void {
  act(() => {
    session.undo()
  })
}
