import { useEffect, type ReactElement } from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { EditorSessionProvider } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { createEmptyProject, preferencesForUnits, type Point } from '../../core'
import { coordinateReserve } from '../plan/format-coords'
import { PointerReadoutProvider, useReportPointer } from '../plan/pointer-readout'
import { CoordsReadout } from './coords-readout'

type Units = 'metric' | 'imperial'

const MINUS_SIGN = '−'
const HIDDEN = '[aria-hidden="true"]'

function SeedPointer({ world }: { world: Point }): null {
  const report = useReportPointer()
  useEffect(() => {
    report(world)
  }, [report, world])
  return null
}

function Harness({ units, world }: { units: Units; world: Point | null }): ReactElement {
  const project = createEmptyProject({
    name: 'Sample plan',
    units,
    period: 'modern',
    appVersion: '0.0.0',
  })
  return (
    <EditorSessionProvider session={createEditorSession(project)}>
      <PointerReadoutProvider>
        {world === null ? null : <SeedPointer world={world} />}
        <CoordsReadout />
      </PointerReadoutProvider>
    </EditorSessionProvider>
  )
}

/**
 * The footprint-bearing markup: every element that is, or holds, an aria-hidden reserve
 * ghost, with its class and ghost text. Elements and text that carry only live values
 * are left out, because the live value is the one thing allowed to differ.
 */
function footprint(node: Node): string {
  if (!(node instanceof Element)) {
    return ''
  }
  const hidden = node.matches(HIDDEN)
  if (!hidden && node.querySelector(HIDDEN) === null) {
    return ''
  }
  const inner = hidden ? (node.textContent ?? '') : [...node.childNodes].map(footprint).join('')
  return `<${node.tagName} class="${node.getAttribute('class') ?? ''}">${inner}</${node.tagName}>`
}

function liveText(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement
  clone.querySelectorAll(HIDDEN).forEach((ghost) => ghost.remove())
  return clone.textContent ?? ''
}

function renderReadout(units: Units, world: Point | null) {
  const { container, unmount } = render(<Harness units={units} world={world} />)
  const result = {
    footprint: [...container.childNodes].map(footprint).join(''),
    live: liveText(container),
    ghosts: [...container.querySelectorAll(HIDDEN)].map((ghost) => ghost.textContent),
  }
  unmount()
  return result
}

describe('CoordsReadout', () => {
  it.each<{ units: Units; world: Point }>([
    { units: 'metric', world: { x: 1000, y: 2000 } },
    { units: 'metric', world: { x: -12340, y: -5670 } },
    { units: 'metric', world: { x: 50, y: -3200 } },
    { units: 'imperial', world: { x: -3657.6, y: 1219.2 } },
  ])('keeps the same footprint when the pointer is at $world in $units', ({ units, world }) => {
    const offCanvas = renderReadout(units, null)
    const atPointer = renderReadout(units, world)

    const reserve = coordinateReserve(preferencesForUnits(units))
    const cellGhosts = [MINUS_SIGN, ...reserve]
    expect(offCanvas.ghosts).toEqual([...cellGhosts, ...cellGhosts])
    expect(offCanvas.footprint).not.toBe('')
    expect(offCanvas.live).not.toMatch(/\d/)
    expect(atPointer.live).toMatch(/\d/)
    expect(atPointer.footprint).toBe(offCanvas.footprint)
    expect(atPointer.ghosts).toEqual(offCanvas.ghosts)
  })

  it('shows the live coordinates as an x cell and a y cell separated by a comma', () => {
    expect(renderReadout('metric', { x: -1000, y: 2000 }).live).toBe(`${MINUS_SIGN}1.00 m, 2.00 m`)
  })

  it('gives every reserve ghost a slot that the stylesheet can stack it in', () => {
    const { container } = render(<Harness units="metric" world={{ x: 1000, y: 2000 }} />)
    const ghosts = [...container.querySelectorAll(HIDDEN)]
    expect(ghosts.length).toBeGreaterThan(0)
    for (const ghost of ghosts) {
      expect(ghost).toHaveClass('status-bar__coords-ghost')
      expect(ghost.parentElement).toHaveClass('status-bar__coords-slot')
    }
    const slots = new Set(ghosts.map((ghost) => ghost.parentElement))
    const magnitudeSlots = [...slots].filter((slot) =>
      slot?.classList.contains('status-bar__coords-magnitude'),
    )
    expect(slots.size).toBe(4)
    expect(magnitudeSlots).toHaveLength(2)
  })
})
