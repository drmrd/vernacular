import { act, fireEvent, screen } from '@testing-library/react'
import { expect } from 'vitest'
import {
  candidateFlight,
  flightCandidate,
  newFlightRun,
  resolveGradeElevation,
  setSiteGradeElevation,
  type DrawnFlight,
  type FlightCandidate,
  type Point,
  type Porch,
  type PorchContext,
  type PorchSteps,
} from '../../../core'
import { screenToWorld, type Viewport } from '../../plan/viewport'
import { GROUND_FLOOR_ID } from '../roof/roof-tool-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  mountSelectedPorch,
  type MountSelectedPorchOptions,
} from './porch-steps-test-support'
import { EAST_OUT, FRONT_FACE_MM } from './porch-tool-test-support'

const ONE_METER_MM = 1000
const NEAR_ENOUGH_MM = 1
const JUST_OUTSIDE_MM = 20

/** The middle of the east side of the front porch, on the side itself. */
export const EAST_MIDDLE: Point = { x: EAST_OUT.x, y: (FRONT_FACE_MM + EAST_OUT.y) / 2 }

/** Over the south side of the front porch, east of the flight it holds there, where the ghost snaps. */
export const ON_THE_SOUTH_SIDE: Point = { x: 6000, y: EAST_OUT.y - JUST_OUTSIDE_MM }

/** The point this far outside the east side, level with its middle; negative is inside the deck. */
export function eastOf(distanceMm: number): Point {
  return { x: EAST_MIDDLE.x + distanceMm, y: EAST_MIDDLE.y }
}

/** The point on the deck edge where `flight` is centered, in plan millimeters. */
export function flightCenter(porch: Porch, flight: Pick<PorchSteps, 'edgeId' | 'position'>): Point {
  const index = porch.outline.findIndex((edge) => edge.id === flight.edgeId)
  const start = porch.outline[index]!.start
  const end = porch.outline[(index + 1) % porch.outline.length]!.start
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const along = flight.position / length
  return { x: start.x + (end.x - start.x) * along, y: start.y + (end.y - start.y) * along }
}

const isNear = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= NEAR_ENOUGH_MM

function screenPoints(element: Element, viewport: Viewport): Point[] {
  const numbers = (element.getAttribute('points') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  return Array.from({ length: numbers.length / 2 }, (_, index) =>
    screenToWorld({ x: numbers[2 * index]!, y: numbers[2 * index + 1]! }, viewport),
  )
}

/** The viewport the plan shows, read back from where it puts two plan points on the screen. */
function viewportBehind(
  clientOf: (point: Point) => { clientX: number; clientY: number },
): Viewport {
  const origin = clientOf({ x: 0, y: 0 })
  const unit = clientOf({ x: ONE_METER_MM, y: 0 })
  return {
    scale: (unit.clientX - origin.clientX) / ONE_METER_MM,
    offset: { x: origin.clientX, y: origin.clientY },
  }
}

interface DrawnGhost {
  readonly treads: readonly (readonly Point[])[]
  readonly lines: readonly (readonly Point[])[]
}

/** Expects the drawn ghost to hold the treads of `flight`, in order, and a line across its span. */
function expectTreadsAndSpan({ treads, lines }: DrawnGhost, { derived, span }: DrawnFlight): void {
  expect(treads).toHaveLength(derived.treads.length)
  derived.treads.forEach((tread, index) => {
    expect(treads[index]).toHaveLength(tread.corners.length)
    tread.corners.forEach((corner, at) => expect(isNear(treads[index]![at]!, corner)).toBe(true))
  })
  const [from, to] = span
  const spanIsDrawn = lines.some(
    ([a, b, ...rest]) =>
      rest.length === 0 &&
      a !== undefined &&
      b !== undefined &&
      ((isNear(a, from) && isNear(b, to)) || (isNear(a, to) && isNear(b, from))),
  )
  expect(spanIsDrawn).toBe(true)
}

/** The mount of a selected porch, with its plan pointer: what `mountSelectedPorch` returns. */
export type MountedPorch = ReturnType<typeof mountSelectedPorch>

/**
 * Readers for the ghost the plan draws and for the flight that the core says a pointer at a plan
 * point shows, over a mounted porch.
 */
export function ghostReaders(mounted: MountedPorch) {
  const viewport = (): Viewport => viewportBehind(mounted.clientOf)
  const context = (): PorchContext => {
    const project = mounted.session.getProject()
    const floor = project.floors.find(({ id }) => id === GROUND_FLOOR_ID)!
    return { floor, gradeElevation: resolveGradeElevation(project.site) }
  }
  const current = (): Porch => mounted.storedPorch() ?? mounted.porch
  const candidateAt = (point: Point, onPorch: Porch = current()): FlightCandidate | undefined =>
    flightCandidate(onPorch, { point, snapRadiusMm: mounted.snapRadiusMm(), lift: 0 }, context())
  const drawnAt = (point: Point, onPorch: Porch = current()): DrawnFlight => {
    const candidate = candidateAt(point, onPorch)
    if (candidate === undefined) throw new Error('The porch has no open side with room')
    return candidateFlight(candidate)
  }
  const ghostTreads = (): Point[][] =>
    screen.queryAllByTestId('plan-tool-ghost').map((tread) => screenPoints(tread, viewport()))
  const ghostLines = (): Point[][] =>
    screen.queryAllByTestId('plan-tool-ghost-line').map((line) => screenPoints(line, viewport()))
  return {
    ...mounted,
    /** The porch as the session stores it now. */
    current,
    /** The levels the core measures a flight against, as the session has them now. */
    context,
    candidateAt,
    drawnAt,
    /** How far from an open side the pointer still snaps: the snap radius plus the run of a flight. */
    reachMm: (): number => mounted.snapRadiusMm() + newFlightRun(current(), context()),
    /** The corners of each tread of the ghost, in plan millimeters. */
    ghostTreads,
    /** The open shapes of the ghost, in plan millimeters. */
    ghostLines,
    /** Whether every shape of the ghost is drawn floating, that is, not snapped. */
    ghostFloats: (): boolean => {
      const shapes = screen.queryAllByTestId(/^plan-tool-ghost(-line)?$/)
      return shapes.length > 0 && shapes.every((shape) => shape.dataset.floating === 'true')
    },
    expectGhostToShow: (flight: DrawnFlight): void =>
      expectTreadsAndSpan({ treads: ghostTreads(), lines: ghostLines() }, flight),
    /** The pointer leaves the plan canvas. */
    leavePlan: (): void => {
      fireEvent.pointerLeave(screen.getByLabelText('Floor plan'))
    },
  }
}

export interface MountArmedPorchOptions extends MountSelectedPorchOptions {
  /**
   * How far the ground lies below the finished floor of the story, so the deck stands that far
   * above it less its own drop. The default leaves the front porch a flight with treads; 0 leaves
   * the site as the project has it, with the deck at the ground and a flight with no tread.
   */
  readonly groundBelowFloorMm?: number
}

const DEFAULT_GROUND_BELOW_FLOOR_MM = 600

/**
 * The tool rail, the inspector, and the plan over the invented story, holding the porch with the
 * porch selected and nothing armed, with the readers of `ghostReaders`. The commands of the setup
 * are left out of `dispatched()`.
 */
export function mountPorchWithGround(
  porch?: Porch,
  { groundBelowFloorMm = DEFAULT_GROUND_BELOW_FLOOR_MM, ...options }: MountArmedPorchOptions = {},
) {
  const mounted = mountSelectedPorch(porch, options)
  if (groundBelowFloorMm !== 0) {
    act(() => mounted.session.dispatch(setSiteGradeElevation(-groundBelowFloorMm)))
  }
  const setup = mounted.dispatched().length
  return {
    ...ghostReaders(mounted),
    dispatched: () => mounted.dispatched().slice(setup),
  }
}

/** The same mount with "Add steps" armed by a pointer click. */
export async function mountArmedPorch(porch?: Porch, options: MountArmedPorchOptions = {}) {
  const mounted = mountPorchWithGround(porch, options)
  await clickAddSteps()
  expect(activeToolName()).toBe('Add steps')
  return mounted
}

export type HeldKey = 'Enter' | ' '

/**
 * Holds the key on the focused "Add steps" as a browser does: the first keydown and then
 * `event.repeat` ones, with the click that Enter makes on each keydown that no handler prevented
 * and the click that Space makes once, on release. The user-event library sets no `repeat`, so the
 * events are dispatched here.
 */
export function holdOnAddSteps(key: HeldKey, presses: number): void {
  const button = addStepsButton()
  act(() => button.focus())
  const init = { key, code: key === ' ' ? 'Space' : key }
  let firstKeydownWentThrough = false
  for (let press = 0; press < presses; press += 1) {
    const unprevented = fireEvent.keyDown(button, { ...init, repeat: press > 0 })
    if (press === 0) firstKeydownWentThrough = unprevented
    if (key === 'Enter' && unprevented) fireEvent.click(button, { detail: 0 })
  }
  fireEvent.keyUp(button, init)
  if (key === ' ' && firstKeydownWentThrough) fireEvent.click(button, { detail: 0 })
}
