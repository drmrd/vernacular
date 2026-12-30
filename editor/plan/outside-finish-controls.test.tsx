import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  CLEAR_SURFACE_PAINT,
  exteriorRegionRef,
  facetWallId,
  surfaceKey,
  type Project,
  type ProjectCommand,
  type SurfaceRef,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import {
  DISTINCT_COLORS,
  claddingOf,
  paintOf,
} from '../paint/cladding-values-fixtures-test-support'
import { newHouseProject } from '../paint/texture-picker-test-support'
import { FinishStatus } from './finish-status'
import { outsideFinishStatus } from './finish-status-lines'
import { FollowsOwner } from './follows-owner-test-support'
import { outdoorWall } from './outdoor-wall-test-support'
import {
  OutsideAppliesTo,
  OutsideFinishControls,
  type OutsideFinishControlsProps,
} from './outside-finish-controls'
import {
  STORY,
  pressedScope,
  scopeNames,
  scopeOption,
} from './wall-finish-section-outside-fixtures-test-support'

afterEach(cleanup)

const FACET_ID = facetWallId('b1', 1)
const OUTSIDE = exteriorRegionRef(FACET_ID, 'right')
const CHIP = DISTINCT_COLORS[0]!
const CLAPBOARD = claddingOf('clapboard')
const STUCCO = claddingOf('stucco')

type Story = NonNullable<Parameters<typeof outdoorWall>[0]>['story']
type Placed = { part?: 'wall' | 'facet' }

const FACET: Placed = { part: 'facet' }
const CLAD: Story = { hasCladding: true }

type HeldControlsProps = Omit<OutsideFinishControlsProps, 'surface' | 'takeOff'> & {
  initial: SurfaceRef
}

/** The switch, the status line, and the controls, placed and held as the section around them does. */
function HeldControls({ initial, ...props }: HeldControlsProps) {
  const [surface, setSurface] = useState(initial)
  return (
    <>
      <OutsideAppliesTo {...props} surface={surface} onSelectSurface={setSurface} />
      <FinishStatus text={outsideFinishStatus(surface, props.outdoor.story)} />
      <OutsideFinishControls
        {...props}
        surface={surface}
        takeOff={(clearFinish) => clearFinish()}
      />
    </>
  )
}

interface Setup {
  /** Absent leaves the controls without the prop. */
  placed?: Placed
  story?: Story
  surface?: SurfaceRef
  paint?: Project['paint']
}

/** The controls of one facet over a live session whose project holds `paint`. */
function renderControls({ placed = FACET, story = {}, surface = OUTSIDE, paint = {} }: Setup) {
  const project = newHouseProject()
  project.paint = structuredClone(paint)
  const session = createEditorSession(project)
  const dispatch = vi.fn<(command: ProjectCommand) => void>((command) => {
    session.dispatch(command)
  })
  const current = () => session.getProject().paint
  render(
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <FollowsOwner
          owner={{ subscribe: session.subscribe, current }}
          field={(stored) => (
            <HeldControls
              {...placed}
              face={{ wallId: FACET_ID, side: 'right' }}
              outdoor={outdoorWall({ story })}
              initial={surface}
              treatmentFor={(ref) => stored?.[surfaceKey(ref)]}
              recent={[]}
              dispatch={dispatch}
            />
          )}
        />
      </SurfaceSelectionProvider>
    </EditorSessionProvider>,
  )
  const entry = (ref: SurfaceRef) => current()?.[surfaceKey(ref)]
  return { dispatch, entry }
}

const button = (name: string) => screen.getByRole('button', { name })
const query = (name: string) => screen.queryByRole('button', { name })

const FACET_LINE = 'This facet shows the cladding of its story.'
const WALL_LINE = 'This side shows the cladding of its story.'
const USE_STORY = "Use the story's cladding"
const REMOVE_FACET = "Remove this facet's cladding"
const REMOVE_WALL = "Remove this wall's cladding"

describe('the controls under Outside of a bay facet', () => {
  it('offer "This story" and "This facet" in the group "Applies to"', () => {
    renderControls({ story: CLAD })

    expect(scopeNames()).toEqual(['This story', 'This facet'])
    expect(pressedScope()).toEqual(['This facet'])
  })

  it('go to the story and back to the facet by those names', async () => {
    const user = userEvent.setup()
    renderControls({ story: CLAD, paint: paintOf([STORY, CLAPBOARD]) })

    await user.click(scopeOption('This story'))
    expect(pressedScope()).toEqual(['This story'])
    expect(screen.queryByText(FACET_LINE)).not.toBeInTheDocument()

    await user.click(scopeOption('This facet'))
    expect(pressedScope()).toEqual(['This facet'])
    expect(screen.getByText(FACET_LINE)).toBeInTheDocument()
  })

  it('say that the facet shows the cladding of its story', () => {
    renderControls({ story: CLAD, paint: paintOf([STORY, CLAPBOARD]) })

    expect(screen.getByText(FACET_LINE)).toBeInTheDocument()
    expect(screen.queryByText(WALL_LINE)).not.toBeInTheDocument()
  })

  it('name the facet on the button that removes its cladding on a story with none', () => {
    renderControls({ paint: paintOf([OUTSIDE, STUCCO]) })

    expect(button(REMOVE_FACET)).toBeInTheDocument()
    expect(query(REMOVE_WALL)).not.toBeInTheDocument()
  })

  it('clear the facet alone with "Use the story\'s cladding"', async () => {
    const user = userEvent.setup()
    const paint = paintOf([STORY, CLAPBOARD], [OUTSIDE, STUCCO])
    const { dispatch, entry } = renderControls({ story: CLAD, paint })

    await user.click(button(USE_STORY))

    expect(dispatch).toHaveBeenCalledOnce()
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      type: CLEAR_SURFACE_PAINT,
      params: { key: surfaceKey(OUTSIDE) },
    })
    expect(entry(OUTSIDE)).toBeUndefined()
    expect(entry(STORY)).toEqual(CLAPBOARD)
  })

  it('store the pattern of the story in a new color on the facet alone', async () => {
    const user = userEvent.setup()
    const { entry } = renderControls({ story: CLAD, paint: paintOf([STORY, CLAPBOARD]) })

    await user.click(button(CHIP.name))

    expect(entry(OUTSIDE)).toMatchObject({
      kind: 'pattern',
      patternId: 'clapboard',
      colors: expect.arrayContaining([CHIP.color]),
    })
    expect(entry(STORY)).toEqual(CLAPBOARD)
  })

  it.each([
    {
      story: 'a cladding',
      paint: paintOf([STORY, CLAPBOARD]),
      names: [
        "Reset the walls to the story's cladding",
        'Apply to every story',
        "Remove the story's cladding",
      ],
    },
    {
      story: 'none',
      paint: paintOf(),
      names: ["Remove the walls' own cladding", 'Apply to every story'],
    },
  ])('offer the actions of a story with $story by their names on the wall', ({ paint, names }) => {
    const story = { ...CLAD, ownCladdings: 1, ownCladdingRefs: [OUTSIDE] }

    renderControls({
      story: { ...story, otherFloorIds: ['upper'] },
      surface: STORY,
      paint,
    })

    expect(pressedScope()).toEqual(['This story'])
    expect(screen.getByText('1 wall has its own cladding.')).toBeInTheDocument()
    for (const name of names) expect(button(name)).toBeInTheDocument()
  })
})

const OF_A_WALL: { given: string; placed: Placed }[] = [
  { given: 'no part', placed: {} },
  { given: 'the part "wall"', placed: { part: 'wall' } },
]

describe.each(OF_A_WALL)('the controls under Outside with $given', ({ placed }) => {
  it('speak of this wall and this side', () => {
    renderControls({ placed, story: CLAD, paint: paintOf([STORY, CLAPBOARD]) })

    expect(scopeNames()).toEqual(['This story', 'This wall'])
    expect(screen.getByText(WALL_LINE)).toBeInTheDocument()
  })

  it('name the wall on the button that removes its cladding on a story with none', () => {
    renderControls({ placed, paint: paintOf([OUTSIDE, STUCCO]) })

    expect(button(REMOVE_WALL)).toBeInTheDocument()
  })
})
