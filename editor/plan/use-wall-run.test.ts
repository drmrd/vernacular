import { afterEach, describe, it, expect } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'
import { addFloor, addWall, createEmptyProject, createFloor, type Point } from '../../core'
import { createEditorSession } from '../../session/testing'
import { useWallRun, type WallCornerOutcome, type WallRunDeps } from './use-wall-run'

afterEach(cleanup)

const GROUND = 'ground'
const UPPER = 'upper'
const FIRST: Point = { x: 0, y: 0 }
const SECOND: Point = { x: 3000, y: 0 }
const ELSEWHERE_START: Point = { x: 0, y: 5000 }
const ELSEWHERE_END: Point = { x: 3000, y: 5000 }

function sessionWithTwoFloors() {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', { id: GROUND, walls: [] }),
    createFloor('Upper', { id: UPPER, walls: [] }),
  ]
  return createEditorSession(project)
}

function mountRun() {
  const session = sessionWithTwoFloors()
  const initialProps: WallRunDeps = { session, tool: 'draw-wall', activeFloorId: GROUND }
  const mounted = renderHook((deps: WallRunDeps) => useWallRun(deps), { initialProps })
  const wallsOn = (floorId: string) =>
    session.getProject().floors.find((floor) => floor.id === floorId)?.walls.length
  const place = (point: Point) =>
    act(() => {
      mounted.result.current.placeCorner(point)
    })
  return { session, mounted, wallsOn, place, initialProps }
}

describe('useWallRun', () => {
  it('commits one wall when a second corner is placed after the first', () => {
    const { mounted, wallsOn, place } = mountRun()

    place(FIRST)
    expect(mounted.result.current.state.phase).toBe('drawing')
    expect(wallsOn(GROUND)).toBe(0)

    place(SECOND)
    expect(wallsOn(GROUND)).toBe(1)
    expect(mounted.result.current.state.phase).toBe('drawing')
  })

  it('undoes the last segment on step back while the run owns the newest change', () => {
    const { mounted, wallsOn, place } = mountRun()
    place(FIRST)
    place(SECOND)

    act(() => mounted.result.current.stepBack())

    expect(wallsOn(GROUND)).toBe(0)
  })

  it('keeps the wall on step back after an unrelated change was dispatched', () => {
    const { session, mounted, wallsOn, place } = mountRun()
    place(FIRST)
    place(SECOND)
    act(() => session.dispatch(addWall(GROUND, ELSEWHERE_START, ELSEWHERE_END)))

    act(() => mounted.result.current.stepBack())

    expect(wallsOn(GROUND)).toBe(2)
  })

  it('reports whether a run was open when it is cancelled', () => {
    const { mounted, place } = mountRun()
    let atRest: boolean | undefined
    let whileDrawing: boolean | undefined

    act(() => {
      atRest = mounted.result.current.cancel()
    })
    place(FIRST)
    act(() => {
      whileDrawing = mounted.result.current.cancel()
    })

    expect(atRest).toBe(false)
    expect(whileDrawing).toBe(true)
    expect(mounted.result.current.state.phase).toBe('idle')
  })

  it.each<[string, Partial<WallRunDeps>]>([
    ['the tool changes', { tool: 'select' }],
    ['the active floor changes', { activeFloorId: UPPER }],
  ])('ends the run and keeps its walls when %s', (_label, change) => {
    const { mounted, wallsOn, place, initialProps } = mountRun()
    place(FIRST)
    place(SECOND)

    mounted.rerender({ ...initialProps, ...change })

    expect(mounted.result.current.state.phase).toBe('idle')
    expect(wallsOn(GROUND)).toBe(1)
  })

  it('ends the run and keeps its walls on finish', () => {
    const { mounted, wallsOn, place } = mountRun()
    place(FIRST)
    place(SECOND)

    act(() => mounted.result.current.finish())

    expect(mounted.result.current.state.phase).toBe('idle')
    expect(wallsOn(GROUND)).toBe(1)
  })
})

describe('useWallRun after the floor of the run was undone', () => {
  function mountOnFloorThatGoes() {
    const project = createEmptyProject({
      name: 'Sample plan',
      units: 'metric',
      period: 'modern',
      appVersion: '0.0.0',
    })
    project.floors = [createFloor('Ground', { id: GROUND, walls: [] })]
    const session = createEditorSession(project)
    session.dispatch(addWall(GROUND, ELSEWHERE_START, ELSEWHERE_END))
    session.dispatch(addFloor('Upper', { id: UPPER }))
    const mounted = renderHook(() =>
      useWallRun({ session, tool: 'draw-wall', activeFloorId: UPPER }),
    )
    return { session, mounted }
  }

  it('keeps the wall of another floor on step back, because the second corner added no step', () => {
    const { session, mounted } = mountOnFloorThatGoes()
    act(() => {
      mounted.result.current.placeCorner(FIRST)
    })
    act(() => {
      session.undo()
    })
    act(() => {
      mounted.result.current.placeCorner(SECOND)
    })

    act(() => mounted.result.current.stepBack())

    expect(session.getProject().floors.find((floor) => floor.id === GROUND)?.walls).toHaveLength(1)
    expect(mounted.result.current.state.phase).toBe('drawing')
  })
})

describe('useWallRun on a project with no floor', () => {
  it('places no corner and leaves the run at rest', () => {
    const session = createEditorSession(
      createEmptyProject({
        name: 'Sample plan',
        units: 'metric',
        period: 'modern',
        appVersion: '0.0.0',
      }),
    )
    const mounted = renderHook(() =>
      useWallRun({ session, tool: 'draw-wall', activeFloorId: null }),
    )
    let outcome: WallCornerOutcome | undefined

    act(() => {
      outcome = mounted.result.current.placeCorner(FIRST)
    })

    expect(outcome).toEqual({ placedSegment: false, ended: false, note: undefined })
    expect(mounted.result.current.state.phase).toBe('idle')
  })
})
