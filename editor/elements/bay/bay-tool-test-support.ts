import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  BAY_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  elementKey,
  type Bay,
  type Point,
  type Project,
} from '../../../core'
import { houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { inMillimeters } from '../roof/roof-tool-plan-test-support'
import {
  GROUND_FLOOR_ID,
  mountRoofTool,
  rectangleWalls,
  type MountRoofToolOptions,
} from '../roof/roof-tool-test-support'

export { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
export { GROUND_FLOOR_ID, UPPER_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'

/** A house with a door across the middle of its south wall, where no bay may stand. */
export function houseWithDoor() {
  const door = createOpening({
    id: 'door',
    type: 'door',
    hostWallId: 'south',
    position: 4000,
    width: 900,
  })
  return houseProject(houseFloor([], { openings: [door] }))
}

const BASEMENT_DEPTH_MM = 3000

/**
 * The invented story of the roof tool tests over a basement. A bay on brackets is refused on the
 * lowest floor, so a test that places one needs a floor below the ground floor.
 */
export function houseOverABasement(): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', { id: GROUND_FLOOR_ID, walls: rectangleWalls() }),
    createFloor('Basement', { id: 'basement', elevation: -BASEMENT_DEPTH_MM }),
  ]
  return project
}

/** The tool rail and the plan over the invented story, with the Bay window tool not yet armed. */
export function mountBayTool(options: MountRoofToolOptions = {}) {
  const mounted = mountRoofTool(options)
  return {
    ...mounted,
    /** The ghost outline in whole plan millimeters, west to east, or `null` when none shows. */
    ghostCorners: (): Point[] | null => {
      const corners = mounted.outlineCorners()
      return corners === null ? null : inMillimeters(corners)
    },
    /** The pointer leaves the plan canvas. */
    leavePlan: (): void => {
      fireEvent.pointerLeave(screen.getByLabelText('Floor plan'))
    },
    /** The bays of the ground floor, in the order they were added. */
    bays: (): readonly Bay[] =>
      mounted.session.getProject().floors.find((floor) => floor.id === GROUND_FLOOR_ID)?.bays ?? [],
  }
}

/** Chooses the Bay window tool through its chip, then moves focus off the chip, as a user does. */
export async function armBayTool(): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: 'Bay window' }))
  act(() => (document.activeElement as HTMLElement).blur())
}

/** The tool rail and the plan over the invented story, with the Bay window tool armed. */
export async function mountArmed(options?: MountRoofToolOptions) {
  const mounted = mountBayTool(options)
  await armBayTool()
  return mounted
}

/** Presses a key on the window `times` times over. */
export async function press(
  key: string,
  times = 1,
  modifiers: KeyboardEventInit = {},
): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }),
      )
    })
  }
}

/** Arrow keys from where the candidate shows to `point`, which is a whole number of steps away. */
export async function moveCandidateTo(candidate: () => Point | null, point: Point): Promise<void> {
  const from = candidate() ?? { x: 0, y: 0 }
  const across = (point.x - from.x) / CANDIDATE_STEP_MM
  const up = (point.y - from.y) / CANDIDATE_STEP_MM
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

export function keyOf(bay: Bay): string {
  return elementKey({ kind: BAY_KIND_ID, id: bay.id })
}

/** The field of the tool rail that chooses the form of the bay. */
export function typeField(): HTMLElement {
  return screen.getByLabelText('Bay type')
}

/** The field of the tool rail that chooses the preset of the form. */
export function presetField(): HTMLElement {
  return screen.getByLabelText('Bay preset')
}

/** Chooses the form, which also chooses the first preset of that form. */
export async function chooseType(label: string): Promise<void> {
  await userEvent.selectOptions(typeField(), label)
}

export async function choosePreset(label: string): Promise<void> {
  await userEvent.selectOptions(presetField(), label)
}

/**
 * Puts the choice of the tool rail back to the canted bay at 45 degrees. The choice lasts for the
 * page session, so a test that changes it calls this before its screen is torn down.
 */
export async function restoreDefaultChoice(): Promise<void> {
  const type = screen.queryByLabelText('Bay type')
  if (type === null) return
  await userEvent.selectOptions(type, 'Canted bay')
  await userEvent.selectOptions(presetField(), '45 degrees')
}
