import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'

import { translateElements, type Point } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { createElementEditorRegistry } from '../elements/element-editor'

import {
  mountSelectionMove,
  ON_THE_WALL,
  wall,
  wallBetween,
  type PressScene,
} from './selection-move-test-support'

afterEach(cleanup)

const SELECTED = new Set(['wall:a'])
const WALL_REFERENCE = elementRefOf('wall:a')
const WALL_START = { x: 0, y: 2000 }
const WALL_END = { x: 4000, y: 2000 }
const MOVE_BY = { x: 500, y: 300 }
const AFTER_MOVE = { x: ON_THE_WALL.x + MOVE_BY.x, y: ON_THE_WALL.y + MOVE_BY.y }
const SECONDARY_BUTTON = 2

function selectedWallScene(): PressScene {
  return { graph: sceneGraph({ walls: [wall] }), selectedIds: SELECTED }
}

function draggedWall() {
  const mounted = mountSelectionMove(selectedWallScene())
  mounted.press(ON_THE_WALL)
  return mounted
}

describe('useSelectionMove drag', () => {
  describe('before a drag begins', () => {
    it('consumes no move or release, and shows and commits nothing', () => {
      const mounted = mountSelectionMove(selectedWallScene())

      expect(mounted.move(AFTER_MOVE)).toBe(false)
      expect(mounted.release(AFTER_MOVE)).toBe(false)
      expect(mounted.ghost()).toEqual([])
      expect(mounted.dispatch).not.toHaveBeenCalled()
    })

    it('does not begin under the draw-wall tool', () => {
      const mounted = mountSelectionMove(selectedWallScene(), { tool: 'draw-wall' })

      expect(mounted.press(ON_THE_WALL)).toBe(false)
    })

    it('does not begin from a press with a button that is not the primary one', () => {
      const mounted = mountSelectionMove(selectedWallScene())

      expect(mounted.press(ON_THE_WALL, SECONDARY_BUTTON)).toBe(false)
    })
  })

  describe('during a drag', () => {
    it('consumes a move and shows the wall moved by the pointer displacement with a readout', () => {
      const mounted = draggedWall()

      expect(mounted.move(AFTER_MOVE)).toBe(true)
      expect(mounted.ghost()).toEqual([
        {
          start: { x: WALL_START.x + MOVE_BY.x, y: WALL_START.y + MOVE_BY.y },
          end: { x: WALL_END.x + MOVE_BY.x, y: WALL_END.y + MOVE_BY.y },
        },
      ])
      expect(mounted.readout()).toBeDefined()
    })
  })

  describe('with a custom editor registry', () => {
    it('draws the ghost the editor entry of the dragged kind gives', () => {
      const distinctive = [{ start: { x: 0, y: 0 }, end: { x: 70, y: 40 } }]
      const wallEditor = BUILTIN_ELEMENT_EDITORS.editor('wall')!
      const editors = createElementEditorRegistry([{ ...wallEditor, moveGhost: () => distinctive }])
      const mounted = mountSelectionMove(selectedWallScene(), { editors })
      mounted.press(ON_THE_WALL)

      mounted.move(AFTER_MOVE)

      expect(mounted.ghost()).toEqual([
        {
          start: { x: MOVE_BY.x, y: MOVE_BY.y },
          end: { x: 70 + MOVE_BY.x, y: 40 + MOVE_BY.y },
        },
      ])
    })
  })

  describe('right after the press', () => {
    it('shows a readout anchored at the grab point before any move', () => {
      const mounted = draggedWall()

      expect(mounted.readout()?.anchor).toEqual(ON_THE_WALL)
    })
  })

  describe('on release', () => {
    it('ends the drag, so a further move and release are not consumed and nothing more commits', () => {
      const mounted = draggedWall()
      mounted.move(AFTER_MOVE)
      mounted.release(AFTER_MOVE)

      expect(mounted.move(ON_THE_WALL)).toBe(false)
      expect(mounted.release(ON_THE_WALL)).toBe(false)
      expect(mounted.ghost()).toEqual([])
      expect(mounted.dispatch).toHaveBeenCalledTimes(1)
    })

    it('consumes the release, commits the move once, and clears the ghost and the readout', () => {
      const mounted = draggedWall()
      mounted.move(AFTER_MOVE)

      expect(mounted.release(AFTER_MOVE)).toBe(true)
      expect(mounted.dispatch).toHaveBeenCalledTimes(1)
      expect(mounted.dispatch).toHaveBeenCalledWith(translateElements([WALL_REFERENCE], MOVE_BY))
      expect(mounted.ghost()).toEqual([])
      expect(mounted.readout()).toBeUndefined()
    })

    it('consumes a release at the grab point and commits nothing', () => {
      const mounted = draggedWall()

      expect(mounted.release(ON_THE_WALL)).toBe(true)
      expect(mounted.dispatch).not.toHaveBeenCalled()
    })
  })

  describe('snapping', () => {
    // This end of the unselected wall lies off the 100 mm grid, 7.6 mm from the grid point (500, 2400).
    const OFF_GRID_END: Point = { x: 507, y: 2403 }
    const ONTO_THE_END = { x: 2500, y: 2400 }

    it('pulls the ghost and the commit alike onto the end of a wall that is not selected', () => {
      const other = wallBetween('wall:b', OFF_GRID_END, { x: 507, y: 5000 })
      const graph = sceneGraph({ walls: [wall, other] })
      const mounted = mountSelectionMove({ graph, selectedIds: SELECTED })
      mounted.press(ON_THE_WALL)

      mounted.move(ONTO_THE_END)
      const ghostStart = mounted.ghost()[0]?.start
      const readoutAnchor = mounted.readout()?.anchor
      mounted.release(ONTO_THE_END)

      expect(ghostStart).toEqual(OFF_GRID_END)
      expect(readoutAnchor).toEqual({
        x: ON_THE_WALL.x + OFF_GRID_END.x - WALL_START.x,
        y: ON_THE_WALL.y + OFF_GRID_END.y - WALL_START.y,
      })
      expect(mounted.dispatch).toHaveBeenCalledWith(
        translateElements([WALL_REFERENCE], {
          x: OFF_GRID_END.x - WALL_START.x,
          y: OFF_GRID_END.y - WALL_START.y,
        }),
      )
    })

    it('does not snap the selected wall to its own position, so the grid decides the move', () => {
      const offGrid = wallBetween('wall:a', { x: 70, y: 2000 }, { x: 4070, y: 2000 })
      const mounted = mountSelectionMove({
        graph: sceneGraph({ walls: [offGrid] }),
        selectedIds: SELECTED,
      })
      const nudged = { x: ON_THE_WALL.x + 10, y: ON_THE_WALL.y }
      mounted.press(ON_THE_WALL)

      mounted.move(nudged)
      const ghostStart = mounted.ghost()[0]?.start
      mounted.release(nudged)

      expect(ghostStart).toEqual({ x: 100, y: 2000 })
      expect(mounted.dispatch).toHaveBeenCalledWith(
        translateElements([WALL_REFERENCE], { x: 30, y: 0 }),
      )
    })
  })
})
