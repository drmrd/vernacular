import { describe, it, expect, expectTypeOf, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ActiveFloorProvider, EditorSessionProvider, createActiveFloorStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { createEmptyProject, createFloor, createUnderlay, type ProjectCommand } from '../../core'
import type { UnderlayContextValue } from './use-underlay'
import { UnderlayMenuPanel } from './underlay-menu-panel'
import type { UnderlayPanelProps, UnderlayRowProps } from './underlay-panel'

const loadImage = vi.fn()

vi.mock('./use-underlay', () => ({
  useUnderlay: (): UnderlayContextValue =>
    ({
      loadImage,
      startCalibration: vi.fn(),
      knownDistance: { text: '' },
      setKnownDistance: vi.fn(),
      resolveDrawables: () => [],
    }) as unknown as UnderlayContextValue,
}))

afterEach(() => {
  cleanup()
  loadImage.mockReset()
})

function renderPanel() {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const image = { scope: 'project', contentHash: 'sketch' } as const
  const underlays = [createUnderlay({ image, width: 800, height: 600 })]
  project.floors = [{ ...createFloor('G', { id: 'g' }), underlays }]
  const session = createEditorSession(project)
  const activeFloor = createActiveFloorStore('g')
  render(
    <EditorSessionProvider session={session}>
      <ActiveFloorProvider store={activeFloor}>
        <UnderlayMenuPanel />
      </ActiveFloorProvider>
    </EditorSessionProvider>,
  )
  return session
}

describe('UnderlayMenuPanel', () => {
  it('loads an underlay image from the menu launcher', async () => {
    const user = userEvent.setup()

    renderPanel()

    await user.click(screen.getByRole('button', { name: /underlay/i }))
    await user.click(screen.getByRole('menuitem', { name: /load image/i }))

    expect(loadImage).toHaveBeenCalledTimes(1)
  })

  it('sends the edits of the menu to the session as project commands', async () => {
    const user = userEvent.setup()
    const session = renderPanel()

    await user.click(screen.getByRole('button', { name: /underlay/i }))
    await user.click(screen.getByRole('checkbox', { name: 'Visible' }))

    expect(session.getProject().floors[0]?.underlays[0]?.visible).toBe(false)
    expectTypeOf<UnderlayPanelProps['dispatch']>().parameter(0).toEqualTypeOf<ProjectCommand>()
    expectTypeOf<UnderlayRowProps['dispatch']>().parameter(0).toEqualTypeOf<ProjectCommand>()
  })
})
