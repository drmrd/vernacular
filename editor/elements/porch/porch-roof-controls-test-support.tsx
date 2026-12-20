// editor/elements/porch/porch-roof-controls-test-support.tsx
import { render, screen, within } from '@testing-library/react'
import { expect } from 'vitest'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import type { EditorSession } from '../../../bridge'
import { BUILTIN_ELEMENT_KINDS, RuleError, type Porch } from '../../../core'
import { createEditorSession } from '../../../session/testing'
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
  const refuse = (): never => {
    throw new Error('The command failed and was rolled back', { cause: new RuleError(sentence) })
  }
  render(
    <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
      <PorchInspector
        element={PORCH_REF}
        nodes={nodes}
        project={session.getProject()}
        graph={graph}
        activeFloorId="ground"
        dispatch={refuse}
      />
    </SurfaceSelectionProvider>,
  )
}
