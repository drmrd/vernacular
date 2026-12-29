// Test-only support for the finish areas section suites. Nothing outside a test imports this,
// so the @testing-library/react dependency never reaches the shipped bundle.
import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { EditorSessionProvider } from '../../bridge'
import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import { createEditorSession } from '../../session/testing'
import { startingShapes } from '../paint/finish-area-shapes'
import { newHouseProject } from '../paint/texture-picker-test-support'
import { FinishAreasSection, type FinishAreasSectionProps } from './finish-areas-section'
import { DADO, WALLS } from './finish-areas-section-fixtures-test-support'

/** Renders the section with one chosen area, "Dado", unless the props say otherwise. */
export function renderAreas(changes: Partial<FinishAreasSectionProps> = {}) {
  const calls = {
    onChoose: vi.fn<FinishAreasSectionProps['onChoose']>(),
    onAdd: vi.fn<FinishAreasSectionProps['onAdd']>(),
    onUpdate: vi.fn<FinishAreasSectionProps['onUpdate']>(),
    onMove: vi.fn<FinishAreasSectionProps['onMove']>(),
    onRemove: vi.fn<FinishAreasSectionProps['onRemove']>(),
    onPointAtWall: vi.fn<FinishAreasSectionProps['onPointAtWall']>(),
  }
  const session = createEditorSession(newHouseProject())
  const section = (shown: Partial<FinishAreasSectionProps>) => (
    <EditorSessionProvider session={session}>
      <FinishAreasSection
        areas={[DADO]}
        walls={WALLS}
        activeAreaId="dado"
        shapes={startingShapes('room-walls')}
        preferences={DEFAULT_METRIC_PREFERENCES}
        words={{ bottom: 'above the floor', top: 'below the ceiling' }}
        {...calls}
        {...shown}
      />
    </EditorSessionProvider>
  )
  const { container, rerender } = render(section(changes))
  /** Shows the same section with other props, as its owner does after a choice. */
  const showAgain = (next: Partial<FinishAreasSectionProps>): void => rerender(section(next))
  return { ...calls, container, showAgain }
}

export function wallBox(name: string): HTMLElement {
  return screen.getByRole('checkbox', { name })
}

/** The row of an area, which the buttons that move or remove it do not match. */
export function areaRow(name: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${name}`) })
}
