import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import type { Floor, Project, Wall } from '../model/types'
import type { BaySceneNode } from './bay-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

function bayNodesAfter(derive: ReturnType<typeof createSceneGraphDeriver>, project: Project) {
  return (derive(project).elements.bay ?? []) as readonly BaySceneNode[]
}

function ground(project: Project): Floor {
  return project.floors[0] as Floor
}

function withWall(project: Project, id: string, changes: Partial<Wall>): Project {
  const walls = ground(project).walls.map((wall) =>
    wall.id === id ? { ...wall, ...changes } : wall,
  )
  return { ...project, floors: [{ ...ground(project), walls }] }
}

describe('the nodes of the bays after an edit', () => {
  const project = houseProject(houseFloor([southBay()]))

  it('stay the same objects, in the same array, after an edit to a wall that holds no bay', () => {
    const derive = createSceneGraphDeriver()
    const before = bayNodesAfter(derive, project)

    const after = bayNodesAfter(derive, withWall(project, 'north', { thickness: 200 }))

    expect(after).toBe(before)
    expect(after[0]).toBe(before[0])
  })

  it('stay the same objects after the project is renamed', () => {
    const derive = createSceneGraphDeriver()
    const before = bayNodesAfter(derive, project)

    const after = bayNodesAfter(derive, { ...project, meta: { ...project.meta, name: 'Renamed' } })

    expect(after[0]).toBe(before[0])
  })

  it('has a new node for a bay that changed, and none of the other bay is rebuilt', () => {
    const derive = createSceneGraphDeriver()
    const twoBays = houseProject(
      houseFloor([
        southBay({ id: 'west-bay', position: 2000 }),
        southBay({ id: 'east-bay', position: 6000 }),
      ]),
    )
    const before = bayNodesAfter(derive, twoBays)
    const [west, east] = ground(twoBays).bays ?? []

    const after = bayNodesAfter(derive, {
      ...twoBays,
      floors: [{ ...ground(twoBays), bays: [{ ...west!, depth: 900 }, east!] }],
    })

    expect(after[0]).not.toBe(before[0])
    expect(after[0]?.values.depth).toBe(900)
    expect(after[1]).toBe(before[1])
  })

  it('has a new node for a bay whose host wall changed', () => {
    const derive = createSceneGraphDeriver()
    const before = bayNodesAfter(derive, project)

    const after = bayNodesAfter(derive, withWall(project, 'south', { thickness: 200 }))

    expect(after[0]).not.toBe(before[0])
    expect(after[0]?.hostThickness).toBe(200)
  })
})
