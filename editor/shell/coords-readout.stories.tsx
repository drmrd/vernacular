import { useEffect, useMemo, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'
import { EditorSessionProvider } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { createEmptyProject, feetToMillimeters, type Point } from '../../core'
import { PointerReadoutProvider, useReportPointer } from '../plan/pointer-readout'
import { CoordsReadout } from './coords-readout'

const meta: Meta<typeof CoordsReadout> = {
  title: 'Editor/CoordsReadout',
  component: CoordsReadout,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof CoordsReadout>

// The readout renders nothing until a world point is reported, so the harness
// seeds one through the same reporter the plan canvas uses on a pointer move.
// This drives the real coordinate text the user sees while hovering the plan,
// not a contrived placeholder, and gives the visual gate content to snapshot.
function SeedPointer({ world }: { world: Point }): null {
  const report = useReportPointer()
  useEffect(() => {
    report(world)
  }, [report, world])
  return null
}

interface CoordsReadoutHarnessProps {
  units: 'metric' | 'imperial'
  world: Point
}

function CoordsReadoutHarness({ units, world }: CoordsReadoutHarnessProps): ReactElement {
  const session = useMemo(() => {
    const project = createEmptyProject({
      name: 'Sample plan',
      units,
      period: 'modern',
      appVersion: '0.0.0',
    })
    return createEditorSession(project)
  }, [units])

  return (
    <EditorSessionProvider session={session}>
      <PointerReadoutProvider>
        <SeedPointer world={world} />
        <CoordsReadout />
      </PointerReadoutProvider>
    </EditorSessionProvider>
  )
}

// The readout stacks aria-hidden reserve ghosts over each live value, so the text
// a user reads is the canvas text without the ghosts.
function visibleText(canvasElement: HTMLElement): string {
  const clone = canvasElement.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[aria-hidden="true"]').forEach((ghost) => ghost.remove())
  return clone.textContent ?? ''
}

export const Metric: Story = {
  render: () => <CoordsReadoutHarness units="metric" world={{ x: 1000, y: 2000 }} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(visibleText(canvasElement)).toBe('1.00 m, 2.00 m'))
  },
}

export const Imperial: Story = {
  render: () => (
    <CoordsReadoutHarness
      units="imperial"
      world={{ x: feetToMillimeters(3), y: feetToMillimeters(4) }}
    />
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(visibleText(canvasElement)).toBe("3', 4'"))
  },
}
