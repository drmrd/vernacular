import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { EditorSessionProvider } from '../../bridge'
import { DEFAULT_METRIC_PREFERENCES, createEmptyProject } from '../../core'
import { createEditorSession } from '../../session/testing'
import { atInspectorContentWidth } from '../elements/inspector-panel-width-story-support'
import { startingShapes } from '../paint/finish-area-shapes'
import { FinishAreasSection } from './finish-areas-section'
import {
  DADO_HEIGHT,
  EAST,
  LOST,
  NORTH,
  SOUTH,
  WALLS,
  areaOf,
  bandOf,
} from './finish-areas-section-fixtures-test-support'

// The areas of an invented parlor.
const SHAPES = startingShapes('room-walls')

const WAINSCOT = areaOf('wainscot', 'Wainscot')
const FRIEZE = areaOf(
  'frieze',
  'Frieze',
  bandOf({ bottom: { from: 'top', mm: 450 }, top: { from: 'top', mm: 0 } }),
)
const ACCENT = areaOf(
  'accent',
  'Stripe',
  bandOf({
    run: { kind: 'faces', spans: [NORTH, EAST] },
    bottom: DADO_HEIGHT,
    top: { from: 'bottom', mm: 1050 },
  }),
)

const ON_A_LOST_WALL = bandOf({
  run: { kind: 'faces', spans: [LOST] },
  bottom: { from: 'bottom', mm: 1500 },
  top: { from: 'bottom', mm: 1800 },
})

/** An area whose part with this index names a wall that the parlor does not have. */
function withALostWall({ region }: ReturnType<typeof areaOf>, partIndex: number) {
  const problem = { regionId: region.id, partIndex, problem: 'wall-not-in-scope' } as const
  return { region, problems: [problem] }
}

const { region: DADO_AND_RAIL } = areaOf('dado', 'Dado and rail')
const PARTLY_DRAWN = withALostWall(
  { region: { ...DADO_AND_RAIL, parts: [bandOf(), ON_A_LOST_WALL] }, problems: [] },
  1,
)
const NOT_DRAWN = withALostWall(areaOf('panel', 'Panel', ON_A_LOST_WALL), 0)

const NICHE = areaOf('niche', 'Niche', {
  kind: 'outline',
  ...SOUTH,
  corners: startingShapes('room-walls')
    .filter(({ id }) => id === 'custom-shape')
    .flatMap((shape) => shape.parts({ faces: WALLS }))
    .flatMap((part) => (part.kind === 'outline' ? part.corners : [])),
})

/** A window in the south wall of the parlor, and a plinth along the foot of it. */
const BEHIND_THE_NICHE = {
  openings: [{ fromMm: 2600, toMm: 3400, bottomMm: 900, topMm: 2100 }],
  others: [
    [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 300 },
      { x: 0, y: 300 },
    ],
  ],
}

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

export const PartsOnALostWall: Story = {
  args: { areas: [PARTLY_DRAWN, NOT_DRAWN], activeAreaId: 'dado' },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    const second = screen.getByRole('button', { name: 'Part 2, band' })
    await userEvent.click(second)

    await expect(second).toHaveAttribute('aria-pressed', 'true')
    await expect(screen.getByText(/so it is not drawn there/)).toBeVisible()
    await expect(screen.getByRole('button', { name: /^Panel/ })).toHaveTextContent('not drawn')
    await expect(screen.getByRole('button', { name: /^Dado and rail/ })).not.toHaveTextContent(
      'not drawn',
    )
  },
}

export const CustomShapeWithItsDiagram: Story = {
  args: {
    areas: [{ ...NICHE, backdropOf: () => BEHIND_THE_NICHE }],
    activeAreaId: 'niche',
    scopeHeightMm: 2400,
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    const diagram = screen.getByRole('application', { name: 'Diagram of the wall face' })

    await expect(diagram).toBeVisible()
    await expect(within(diagram).getAllByRole('button', { name: /^Corner \d of 4,/ })).toHaveLength(
      4,
    )
    await expect(screen.getByRole('table')).toBeVisible()
  },
}
