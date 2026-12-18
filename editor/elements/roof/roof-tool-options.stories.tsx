import { useMemo, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createSelectionStore,
} from '../../../bridge'
import { createEmptyProject, createFloor } from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { RoofToolOptions } from './roof-tool-options'

const FLOOR_ID = 'ground'

function RoofToolOptionsHarness(): ReactElement {
  const session = useMemo(() => {
    const project = createEmptyProject({
      name: 'Sample plan',
      units: 'imperial',
      period: 'modern',
      appVersion: '0.0.0',
    })
    project.floors = [createFloor('Ground', { id: FLOOR_ID })]
    return createEditorSession(project)
  }, [])
  const activeFloor = useMemo(() => createActiveFloorStore(FLOOR_ID), [])
  const selection = useMemo(() => createSelectionStore(), [])

  return (
    <EditorSessionProvider session={session}>
      <ActiveFloorProvider store={activeFloor}>
        <SelectionProvider store={selection}>
          <RoofToolOptions />
        </SelectionProvider>
      </ActiveFloorProvider>
    </EditorSessionProvider>
  )
}

const meta: Meta<typeof RoofToolOptions> = {
  title: 'Editor/Elements/RoofToolOptions',
  component: RoofToolOptions,
  tags: ['autodocs'],
  render: () => <RoofToolOptionsHarness />,
}

export default meta

type Story = StoryObj<typeof RoofToolOptions>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Cover this story' })).toBeEnabled()
  },
}
