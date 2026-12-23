// editor/elements/porch/porch-roof-controls-test-support.tsx
import { render, screen, within } from '@testing-library/react'
import { expect } from 'vitest'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import type { EditorSession } from '../../../bridge'
import { BUILTIN_ELEMENT_KINDS, type Porch } from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import { singleSelectedElement } from '../selected-element'
import { PorchInspector } from './porch-inspector'
import { PORCH_REF, projectWithPorches, storedPorch } from './porch-inspector-test-support'

export function roofFormGroup(): HTMLElement {
  return screen.getByRole('group', { name: 'Roof form' })
}

export function roofFormButton(name: string): HTMLElement {
  return within(roofFormGroup()).getByRole('button', { name })
}

/** The labels of the pressed buttons of the roof form group. */
export function pressedRoofForms(): string[] {
  return within(roofFormGroup())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent ?? '')
}

/** The labels of the buttons of the roof form group, in the order the page lists them. */
export function roofFormButtonLabels(): string[] {
  return within(roofFormGroup())
    .getAllByRole('button')
    .map((button) => button.textContent ?? '')
}

/** The roof side row with the name, a group of the buttons Eave, Gable, and Against a wall. */
export function roofSideRow(name: string): HTMLElement {
  return screen.getByRole('group', { name })
}

export function roofSideButton(rowName: string, label: string): HTMLElement {
  return within(roofSideRow(rowName)).getByRole('button', { name: label })
}

/** The labels of the buttons of the row, in the order the page lists them. */
export function roofSideButtonLabels(rowName: string): string[] {
  return within(roofSideRow(rowName))
    .getAllByRole('button')
    .map((button) => button.textContent ?? '')
}

/** The labels of the pressed buttons of the row. */
export function pressedRoofSideKinds(rowName: string): string[] {
  return within(roofSideRow(rowName))
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent ?? '')
}

/**
 * Expects the page to list exactly the rows with the names given, top to bottom. The rows are the
 * groups whose name ends in "edge", with or without a number.
 */
export function expectRoofSideRows(names: string[]): void {
  expect(screen.queryAllByRole('group', { name: / edge( \d+)?$/ })).toHaveLength(names.length)
  const rows = names.map(roofSideRow)
  rows.slice(1).forEach((row, index) => {
    const before = rows[index]
    expect(before?.compareDocumentPosition(row)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
}

/** The roof edge kind stored on each edge of the porch, by edge id. Absent: no key is stored. */
export function storedRoofEdges(session: EditorSession): Record<string, string | undefined> {
  const outline = storedPorch(session)?.outline ?? []
  return Object.fromEntries(outline.map((edge) => [edge.id, edge.roofEdge]))
}

/**
 * The porch inspector over a project whose commands the rules always refuse with `sentence`, so a
 * press shows what a refusal looks like. The project itself never changes.
 */
export function renderPorchRefusingEveryChange(porch: Porch, sentence: string): void {
  const session = createEditorSession(projectWithPorches([porch]))
  const graph = session.getSceneGraph()
  const nodes = singleSelectedElement([PORCH_REF], graph, BUILTIN_ELEMENT_KINDS)?.nodes ?? []
  expect(nodes).not.toHaveLength(0)
  const refuse = () =>
    rejectedOutcome({ rule: 'porch/roof-side-kind', message: sentence, detail: null })
  render(
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <PorchInspector
          element={PORCH_REF}
          nodes={nodes}
          project={session.getProject()}
          graph={graph}
          activeFloorId="ground"
          dispatch={refuse}
        />
      </SurfaceSelectionProvider>
    </EditorSessionProvider>,
  )
}
