import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { EditorSessionProvider } from '../../bridge'
import { DEFAULT_METRIC_PREFERENCES, createEmptyProject, type Point } from '../../core'
import { createEditorSession } from '../../session/testing'
import { atInspectorContentWidth } from '../elements/inspector-panel-width-story-support'
import { startingShapes } from '../paint/finish-area-shapes'
import { FinishAreasSection } from './finish-areas-section'
import {
  CEILING,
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

const [CUSTOM_SHAPE] = SHAPES.filter(({ id }) => id === 'custom-shape').flatMap((shape) =>
  shape.parts({ faces: WALLS, face: SOUTH }),
)
const NICHE = areaOf('niche', 'Niche', CUSTOM_SHAPE)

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

const CEILING_SHAPES = startingShapes('room-ceiling')

/** A new area of the ceiling shape, with these pieces drawn in its diagram. */
function onTheCeiling(label: string, pieces: readonly (readonly Point[])[]) {
  const [part] = CEILING_SHAPES.filter((shape) => shape.label === label).flatMap((shape) =>
    shape.parts({ faces: WALLS, ceiling: CEILING }),
  )
  const ceilingBackdrop = { piecesOf: () => pieces, others: [] }
  return { ...areaOf('ceiling', label, part), ceilingBackdrop }
}

const ring = (...corners: [number, number][]): Point[] => corners.map(([x, y]) => ({ x, y }))

// The border is 450 deep, and the panel lies 600 in from the walls of the 4000 mm square.
const BORDER = onTheCeiling('Border', [
  ring([0, 0], [4000, 0], [3550, 450], [450, 450]),
  ring([4000, 0], [4000, 4000], [3550, 3550], [3550, 450]),
  ring([4000, 4000], [0, 4000], [450, 3550], [3550, 3550]),
  ring([0, 4000], [0, 0], [450, 450], [450, 3550]),
])
const DIVISION = onTheCeiling('Divide the ceiling', [
  ring([0, 0], [2000, 0], [2000, 4000], [0, 4000]),
])
const PANEL = onTheCeiling('Panel', [ring([600, 600], [3400, 600], [3400, 3400], [600, 3400])])

/** The section over the ceiling of the parlor, with one area of it chosen. */
function overTheCeiling(area: ReturnType<typeof onTheCeiling>) {
  const areas = [area]
  return { on: 'ceiling' as const, ceiling: CEILING, shapes: CEILING_SHAPES, areas }
}

const diagramOfTheCeiling = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('application', { name: /ceiling/i })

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

    const second = screen.getByRole('button', { name: 'Part 2, a band on the walls' })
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

export const BorderOnACeiling: Story = {
  args: { ...overTheCeiling(BORDER), activeAreaId: 'ceiling' },
  play: async ({ canvasElement }) => {
    const diagram = within(diagramOfTheCeiling(canvasElement))

    await expect(diagram.getAllByRole('slider')).toHaveLength(WALLS.length)
    await expect(within(canvasElement).getByRole('textbox', { name: /depth/i })).toHaveValue('450')
  },
}

export const DivisionOfACeiling: Story = {
  args: { ...overTheCeiling(DIVISION), activeAreaId: 'ceiling' },
  play: async ({ canvasElement }) => {
    const diagram = within(diagramOfTheCeiling(canvasElement))

    await expect(diagram.getAllByRole('button', { name: /end of the line/i })).toHaveLength(2)
    await expect(
      within(canvasElement).getByRole('button', { name: 'Other side' }),
    ).toBeInTheDocument()
  },
}

export const PanelOnACeiling: Story = {
  args: { ...overTheCeiling(PANEL), activeAreaId: 'ceiling' },
  play: async ({ canvasElement }) => {
    const diagram = within(diagramOfTheCeiling(canvasElement))

    await expect(diagram.getAllByRole('button', { name: /^Corner \d of 4,/ })).toHaveLength(4)
    await expect(within(canvasElement).getByRole('table')).toBeVisible()
  },
}
