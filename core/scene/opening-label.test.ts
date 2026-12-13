import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { openingLabel } from './opening-label'
import type { OpeningSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

function opening(id: string, type: string): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: `opening:${id}`,
    kind: 'opening',
    floorId: 'g',
    type,
    center: { x: 0, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: 900,
    height: 2032,
    sillHeight: 0,
    hostThickness: 120,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

const siblings = [
  opening('door-a', 'single-swing-door'),
  opening('window-a', 'double-hung-window'),
  opening('door-b', 'single-swing-door'),
]
const context: LabelContext<OpeningSceneNode> = { siblings }

describe('openingLabel', () => {
  it('names the type of the first opening and numbers it 1 within that type', () => {
    expect(openingLabel(siblings[0]!, 0, context)).toBe('Single Swing Door 1')
  })

  it('starts the numbering of another type at 1', () => {
    expect(openingLabel(siblings[1]!, 1, context)).toBe('Double Hung Window 1')
  })

  it('continues the numbering of a type past an opening of another type', () => {
    expect(openingLabel(siblings[2]!, 2, context)).toBe('Single Swing Door 2')
  })
})
