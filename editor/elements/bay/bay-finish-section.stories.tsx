import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn, userEvent } from 'storybook/test'
import {
  MAX_BOW_SEGMENTS,
  exteriorRegionRef,
  facetWallId,
  storyExteriorRef,
  type Bay,
  type Project,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { createEditorSession } from '../../../session/testing'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import { withSession } from '../element-inspector-story-support'
import {
  atInspectorPanelWidth,
  expectPanelNotToScrollSideways,
} from '../inspector-panel-width-story-support'
import { BayFinishSection } from './bay-finish-section'

/** The section of one bay of the sample house, over a session whose project holds `paint`. */
function sceneOf(bay: Bay, paint: Project['paint'] = {}) {
  const session = createEditorSession({ ...houseProject(houseFloor([bay])), paint })
  return {
    decorators: [withSession(session)],
    args: {
      bay,
      floorId: HOUSE_FLOOR_ID,
      project: session.getProject(),
      graph: session.getSceneGraph(),
      dispatch: fn(),
    },
  }
}

const BARE_STORY = sceneOf(southBay())
const OWN_CLADDING = sceneOf(
  southBay(),
  paintOf(
    [storyExteriorRef(HOUSE_FLOOR_ID), claddingOf('clapboard')],
    [exteriorRegionRef(facetWallId('bay-1', 0), 'right'), claddingOf('stucco')],
  ),
)
const NINE_FACETS = sceneOf(sampleBowBay({ side: 'negative', segments: MAX_BOW_SEGMENTS }))

const meta: Meta<typeof BayFinishSection> = {
  title: 'Editor/Elements/BayFinishSection',
  component: BayFinishSection,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
}

export default meta

type Story = StoryObj<typeof BayFinishSection>

export const CantedBayOnABareStory: Story = {
  decorators: BARE_STORY.decorators,
  args: BARE_STORY.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'This story' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const FacetWithItsOwnCladding: Story = {
  decorators: OWN_CLADDING.decorators,
  args: OWN_CLADDING.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.click(screen.getByRole('button', { name: 'This facet' }))
    await expect(screen.getByRole('radio', { name: 'Stucco' })).toBeChecked()
    await expect(
      screen.getByRole('button', { name: "Use the story's cladding" }),
    ).toBeInTheDocument()
    await expect(screen.getByRole('button', { name: 'Apply finish to all facets' })).toBeEnabled()
  },
}

export const BowOfNineFacets: Story = {
  decorators: NINE_FACETS.decorators,
  args: NINE_FACETS.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Facet 9' })).toBeInTheDocument()
    await expectPanelNotToScrollSideways(canvasElement)
  },
}
