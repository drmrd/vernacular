import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { BAY_KIND_ID, type Bay } from '../../../core'
import {
  both,
  BRICK,
  CREAM,
  facetPaint,
  SAGE,
} from '../../../core/bay/bay-facet-paint-test-support'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from '../../../core/bay/bay-test-support'
import { createEditorSession } from '../../../session/testing'
import { ElementInspectorScene } from '../element-inspector-scene-test-support'
import { inspectorStoryScene } from '../element-inspector-story-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { bayEditor } from './bay-editor'
import { BayInspector } from './bay-inspector'

function sceneOf(bay: Bay) {
  const session = createEditorSession(houseProject(houseFloor([bay])))
  return inspectorStoryScene(session, { kind: BAY_KIND_ID, id: bay.id }, HOUSE_FLOOR_ID)
}

const CANTED_BAY = sceneOf(southBay())
const BOX_BAY = sceneOf(sampleBoxBay({ side: 'negative' }))

const BAY_REF = { kind: BAY_KIND_ID, id: 'bay-1' }
const PAINTED_BOW_SESSION = createEditorSession({
  ...houseProject(houseFloor([sampleBowBay({ side: 'negative' })])),
  paint: facetPaint('bay-1', [undefined, both(SAGE), both(CREAM), both(BRICK)]),
})
const PAINTED_BOW = inspectorStoryScene(PAINTED_BOW_SESSION, BAY_REF, HOUSE_FLOOR_ID)

const meta: Meta<typeof BayInspector> = {
  title: 'Editor/Elements/BayInspector',
  component: BayInspector,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
}

export default meta

type Story = StoryObj<typeof BayInspector>

export const CantedBay: Story = {
  decorators: CANTED_BAY.decorators,
  args: CANTED_BAY.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Type')).toHaveDisplayValue('Canted bay')
    await expect(screen.getByLabelText('Width')).toHaveValue('2.462')
  },
}

export const BoxBay: Story = {
  decorators: BOX_BAY.decorators,
  args: BOX_BAY.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Type')).toHaveDisplayValue('Box bay')
    await expect(screen.queryByLabelText('Left side angle')).toBeNull()
  },
}

/** A live session, so the type choice changes the bay and the hint about its paint appears. */
export const PaintRemovedByATypeChange: Story = {
  decorators: PAINTED_BOW.decorators,
  args: PAINTED_BOW.args,
  render: () => (
    <ElementInspectorScene
      editor={bayEditor}
      session={PAINTED_BOW_SESSION}
      element={BAY_REF}
      activeFloorId={HOUSE_FLOOR_ID}
    />
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'Box bay')
    await expect(screen.getByLabelText('Type')).toHaveDisplayValue('Box bay')
    await expect(
      screen.getByText('The paint of 2 facets was removed because the bay has fewer facets now.'),
    ).toBeVisible()
  },
}
