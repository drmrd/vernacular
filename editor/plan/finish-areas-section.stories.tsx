import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { EditorSessionProvider } from '../../bridge'
import {
  DEFAULT_METRIC_PREFERENCES,
  createEmptyProject,
  type FinishRegion,
  type FinishRegionPart,
  type WallFaceId,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { atInspectorContentWidth } from '../elements/inspector-panel-width-story-support'
import { startingShapes } from '../paint/finish-area-shapes'
import { FinishAreasSection } from './finish-areas-section'

// The walls and the areas of an invented parlor.
const faceOf = (wallId: string): WallFaceId => ({ wallId, side: 'left' })
const WALLS = ['South', 'East', 'North', 'West'].map((side) => ({
  face: faceOf(side.toLowerCase()),
  name: `${side} wall`,
}))
const SHAPES = startingShapes('room-walls')

function areaOf(id: string, name: string, part: FinishRegionPart) {
  const region: FinishRegion = {
    id,
    name,
    scope: { kind: 'room', roomRecordId: 'parlor' },
    parts: [part],
  }
  return { region, problems: [] }
}

const EVERY_WALL = { kind: 'all' } as const
const WAINSCOT = areaOf('wainscot', 'Wainscot', {
  kind: 'band',
  run: EVERY_WALL,
  bottom: { from: 'bottom', mm: 0 },
  top: { from: 'bottom', mm: 900 },
})
const FRIEZE = areaOf('frieze', 'Frieze', {
  kind: 'band',
  run: EVERY_WALL,
  bottom: { from: 'top', mm: 450 },
  top: { from: 'top', mm: 0 },
})
const ACCENT = areaOf('accent', 'Stripe', {
  kind: 'band',
  run: { kind: 'faces', spans: [faceOf('north'), faceOf('east')] },
  bottom: { from: 'bottom', mm: 900 },
  top: { from: 'bottom', mm: 1050 },
})

/** Mounts the story in a session, which the height fields need. */
function inSession(): Decorator {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const session = createEditorSession(project)
  return (story) => <EditorSessionProvider session={session}>{story()}</EditorSessionProvider>
}

const meta: Meta<typeof FinishAreasSection> = {
  title: 'Editor/FinishAreasSection',
  component: FinishAreasSection,
  tags: ['autodocs'],
  decorators: [inSession(), atInspectorContentWidth],
  args: {
    areas: [],
    walls: WALLS,
    activeAreaId: undefined,
    shapes: SHAPES,
    preferences: DEFAULT_METRIC_PREFERENCES,
    words: { bottom: 'above the floor', top: 'below the ceiling' },
    onChoose: fn(),
    onAdd: fn(),
    onUpdate: fn(),
    onMove: fn(),
    onRemove: fn(),
    onPointAtWall: fn(),
  },
}

export default meta

type Story = StoryObj<typeof FinishAreasSection>

export const NoAreaYet: Story = {
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await userEvent.click(screen.getByRole('button', { name: 'Add an area' }))
    await userEvent.click(screen.getByRole('menuitem', { name: /^Wainscot/ }))

    await expect(args.onAdd).toHaveBeenCalledOnce()
  },
}

export const WainscotAndFrieze: Story = {
  args: { areas: [FRIEZE, WAINSCOT], activeAreaId: 'wainscot' },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('button', { name: /^Wainscot/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getAllByRole('checkbox')).toHaveLength(WALLS.length)
  },
}

export const AreaWithChosenWalls: Story = {
  args: { areas: [ACCENT], activeAreaId: 'accent' },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('button', { name: 'Chosen walls' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('checkbox', { name: 'North wall' })).toBeChecked()
    await expect(screen.getByRole('checkbox', { name: 'South wall' })).not.toBeChecked()
  },
}
