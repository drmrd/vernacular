import {
  CHIMNEY_KIND_ID,
  builtinPalettes,
  createChimney,
  createEmptyProject,
  createFloor,
  type Chimney,
  type NamedColor,
  type Project,
} from '../../../core'
import { screen } from '@testing-library/react'
import { renderElementInspector } from '../element-editor-test-support'
import { chimneyEditor } from './chimney-editor'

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

/** The names of the swatches shown as chosen; other pressed buttons, like unit toggles, are left out. */
export function chosenSwatches(): string[] {
  const names = new Set(distinctSwatches().map((named) => named.name))
  return screen
    .queryAllByRole('button', { pressed: true })
    .map((button) => button.textContent ?? '')
    .filter((name) => names.has(name))
}
