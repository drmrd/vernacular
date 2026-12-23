import { describe, expect, it } from 'vitest'
import type { EnvironmentScene } from '../../model/environment-scene'
import { createEmptyProject, createFloor } from '../../model/factories'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addEnvironmentScene, renameEnvironmentScene } from './environment-scene-commands'
import { renameFloor, renameProject } from './project-commands'

const FLOOR = 'ground'
const NOON: EnvironmentScene = {
  id: 'scene-1',
  name: 'Summer noon',
  observedAt: '2026-06-21T12:00',
}

function planWithScene(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR })]
  project.environmentScenes = [NOON]
  return project
}

const addSceneNamed = (name: string) => addEnvironmentScene({ ...NOON, id: 'scene-2', name })

describe.each([
  ['nothing', ''],
  ['only spaces', '   '],
])('a name of %s', (_what, name) => {
  it.each<[string, ProjectCommand]>([
    ['the project', renameProject(name)],
    ['a floor', renameFloor(FLOOR, name)],
    ['a new environment scene', addSceneNamed(name)],
    ['an environment scene', renameEnvironmentScene(NOON.id, name)],
  ])('is refused for %s and keeps the project', (_which, command) => {
    const project = planWithScene()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('name/not-empty')
    expect(rejection.message).toMatch(/name/i)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })
})

describe('a name that is not blank', () => {
  it.each<[string, ProjectCommand]>([
    ['the project', renameProject('Garden room')],
    ['a floor', renameFloor(FLOOR, 'Attic')],
    ['a new environment scene', addSceneNamed('Winter dusk')],
    ['an environment scene', renameEnvironmentScene(NOON.id, 'Winter dusk')],
  ])('is applied for %s', (_which, command) => {
    const outcome = projectDispatcher(planWithScene()).dispatch(command)

    expect(outcome.status).toBe('applied')
  })
})
