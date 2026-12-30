import { render, screen, within } from '@testing-library/react'
import { expect, vi } from 'vitest'
import { EditorSessionProvider } from '../../../bridge'
import {
  CHIMNEY_KIND_ID,
  DEFAULT_METRIC_PREFERENCES,
  builtinPalettes,
  createChimney,
  createEmptyProject,
  createFloor,
  type Chimney,
  type NamedColor,
  type Project,
  type ProjectCommand,
  type SurfaceTreatment,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { renderElementInspector } from '../element-editor-test-support'
import { chimneyEditor } from './chimney-editor'
import { ChimneyFinishSection } from './chimney-finish-section'

export const CHIMNEY_ID = 'c1'
export const CHIMNEY_REF = { kind: CHIMNEY_KIND_ID, id: CHIMNEY_ID }
const SWATCH_COUNT = 3
const QUARTER_TURN_RADIANS = Math.PI / 2

export function stack(): Chimney {
  return createChimney({
    id: CHIMNEY_ID,
    position: { x: 2000, y: 1500 },
    width: 800,
    depth: 600,
    rotation: QUARTER_TURN_RADIANS,
    baseFloorId: 'ground',
    heightAboveRoof: 1000,
  })
}

export function projectWith(chimneys: Chimney[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground' }), createFloor('Upper', { id: 'upper' })]
  project.chimneys = chimneys
  return project
}

/** The inspector of the stack with `CHIMNEY_ID` over a live session of the project. */
export function renderStackIn(project: Project) {
  return renderElementInspector(chimneyEditor, { project, element: CHIMNEY_REF })
}

export function renderStack() {
  return renderStackIn(projectWith([stack()]))
}

/** The first palette colors whose names no other palette color shares, so a swatch is found by name. */
export function distinctSwatches(): [NamedColor, NamedColor, NamedColor] {
  const all = Object.values(builtinPalettes.entries).flatMap((palette) => palette.colors)
  const distinct = all.filter(
    (named) => all.filter((other) => other.name === named.name).length === 1,
  )
  return distinct.slice(0, SWATCH_COUNT) as [NamedColor, NamedColor, NamedColor]
}

interface FinishSectionSetup {
  chimney?: Chimney
  treatment?: SurfaceTreatment | undefined
  dispatch?: (command: ProjectCommand) => void
}

/** The Finish section of the stack alone, in a metric project that holds it. */
export function renderFinishSection({
  chimney = stack(),
  treatment,
  dispatch = vi.fn(),
}: FinishSectionSetup = {}) {
  render(
    <EditorSessionProvider session={createEditorSession(projectWith([chimney]))}>
      <ChimneyFinishSection
        chimney={chimney}
        treatment={treatment}
        preferences={DEFAULT_METRIC_PREFERENCES}
        dispatch={dispatch}
      />
    </EditorSessionProvider>,
  )
}

/** On a stack in brick or stone one color name belongs to a brick chip and to a mortar chip. */
function isMortarChip(element: HTMLElement): boolean {
  return screen.queryByRole('group', { name: 'Mortar' })?.contains(element) ?? false
}

/** The chip that colors the stack itself, which stands outside the group "Mortar". */
export function brickColorChip(name: string): HTMLElement {
  const chips = screen.getAllByRole('button', { name }).filter((chip) => !isMortarChip(chip))
  expect(chips).toHaveLength(1)
  return chips[0]!
}

export function mortarChip(name: string): HTMLElement {
  const mortar = screen.getByRole('group', { name: 'Mortar' })
  return within(mortar).getByRole('button', { name })
}

/** The swatches shown as chosen; other pressed buttons, like unit toggles, are left out. */
function pressedSwatches(): HTMLElement[] {
  const names = new Set(distinctSwatches().map((named) => named.name))
  return screen
    .queryAllByRole('button', { pressed: true })
    .filter((button) => names.has(button.textContent ?? ''))
}

export function chosenSwatches(): string[] {
  return pressedSwatches()
    .filter((chip) => !isMortarChip(chip))
    .map((chip) => chip.textContent ?? '')
}

export function chosenMortarSwatches(): string[] {
  return pressedSwatches()
    .filter(isMortarChip)
    .map((chip) => chip.textContent ?? '')
}
