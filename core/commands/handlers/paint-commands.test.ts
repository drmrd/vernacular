import { describe, expect, it } from 'vitest'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  clearSurfacePaint,
  registerPaintCommands,
} from './paint-commands'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject } from '../../model/factories'
import { finishRegionRef } from '../../model/finish-regions'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import { colorFromHex } from '../../color/color'
import type { Project } from '../../model/types'
import { regionKey, roomScope, storedRegion } from '../testing/finish-region-fixture'

const REF: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const SAGE = colorFromHex('#9aa583')

function newProject(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  return new Dispatcher(project, registry)
}

describe('assignSurfacePaint', () => {
  it('paints a wall face with a color and finish', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(assignSurfacePaint(REF, SAGE, 'satin'))
    expect(project.paint?.[surfaceKey(REF)]).toEqual(solidTreatment(SAGE, 'satin'))
  })

  it('defaults the finish to matte when none is given', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(assignSurfacePaint(REF, SAGE))
    expect(project.paint?.[surfaceKey(REF)]).toEqual(solidTreatment(SAGE, 'matte'))
  })

  it('restores absent paint on undo when none existed before', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(assignSurfacePaint(REF, SAGE, 'satin'))
    dispatcher.undo()
    expect(project.paint).toBeUndefined()
  })
})

describe('clearSurfacePaint', () => {
  it('removes a surface assignment and restores it on undo', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(assignSurfacePaint(REF, SAGE, 'satin'))
    dispatcher.dispatch(clearSurfacePaint(REF))
    expect(project.paint?.[surfaceKey(REF)]).toBeUndefined()
    dispatcher.undo()
    expect(project.paint?.[surfaceKey(REF)]).toEqual(solidTreatment(SAGE, 'satin'))
  })
})

describe('assignSurfaceTreatment', () => {
  it('stores the given treatment at the surface key', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(assignSurfaceTreatment(REF, solidTreatment(SAGE, 'gloss')))
    expect(project.paint?.[surfaceKey(REF)]).toEqual(solidTreatment(SAGE, 'gloss'))
  })
})

describe('paint on a finish region', () => {
  const stored = storedRegion('wainscot', roomScope('parlor'))
  const ref = finishRegionRef(stored)

  function projectWithRegion(): Project {
    return { ...newProject(), finishRegions: [stored] }
  }

  it.each(['room', 'story-exterior'] as const)(
    'is not assigned to a region of the %s scope that the project does not hold',
    (scope) => {
      const project = projectWithRegion()
      const dispatcher = dispatcherFor(project)
      const missing: SurfaceRef = { kind: 'finish-region', regionId: 'frieze', scope }

      const outcome = dispatcher.dispatch(assignSurfacePaint(missing, SAGE))

      expect(outcome).toEqual({ status: 'unchanged' })
      expect(project.paint).toBeUndefined()
      expect(dispatcher.canUndo()).toBe(false)
    },
  )

  it('is assigned to and cleared from a region that the project holds', () => {
    const project = projectWithRegion()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(assignSurfacePaint(ref, SAGE))
    expect(project.paint).toEqual({ [regionKey('wainscot')]: solidTreatment(SAGE, 'matte') })

    dispatcher.dispatch(clearSurfacePaint(ref))
    expect(project.paint?.[regionKey('wainscot')]).toBeUndefined()
  })
})
