import { describe, expect, it } from 'vitest'
import {
  SHARED_FLOOR_ID,
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import type { Project } from '../../model/types'
import { Dispatcher } from '../dispatcher'
import { CommandRegistry } from '../command-registry'
import type { ProjectCommandMap } from '../project-command-map'
import { addWall, registerWallCommands } from './wall-commands'

describe('addWall on a floor whose id another floor has too', () => {
  it('leaves the walls of the other story as they were', () => {
    const project = projectWithFloors(groundStory(), upperStory())
    const registry = new CommandRegistry<Project, ProjectCommandMap>()
    registerWallCommands(registry)

    new Dispatcher(project, registry).dispatch(
      addWall(SHARED_FLOOR_ID, { x: 0, y: 2000 }, { x: 4000, y: 2000 }),
    )

    expect(project.floors[0]?.walls).toHaveLength(groundStory().walls.length + 1)
    expect(project.floors[1]?.walls).toEqual(expect.arrayContaining(upperStory().walls))
  })
})
