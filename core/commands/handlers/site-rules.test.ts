import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../model/factories'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { setSiteLocation, setSiteNorthBearing } from './site-commands'

function emptyPlan(): Project {
  return createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
}

const at = (latitude: number, longitude: number) => setSiteLocation({ latitude, longitude })

describe('the site of a project', () => {
  it.each<[string, ProjectCommand]>([
    ['a latitude north of the pole', at(90.5, 0)],
    ['a latitude south of the pole', at(-90.5, 0)],
    ['a latitude that is no number', at(Number.NaN, 0)],
    ['a longitude past 180 degrees east', at(0, 180.5)],
    ['a longitude past 180 degrees west', at(0, -180.5)],
    ['an endless longitude', at(0, Number.POSITIVE_INFINITY)],
    ['a north bearing that is no number', setSiteNorthBearing(Number.NaN)],
    ['an endless north bearing', setSiteNorthBearing(Number.NEGATIVE_INFINITY)],
  ])('refuses %s and keeps the project', (_what, command) => {
    const project = emptyPlan()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('site/location')
    expect(rejection.message).toMatch(/latitude|longitude|location|bearing|north/i)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it.each<[string, ProjectCommand]>([
    ['the north pole on the date line', at(90, 180)],
    ['the south pole on the date line', at(-90, -180)],
    ['a north bearing of a half turn west', setSiteNorthBearing(-Math.PI)],
  ])('takes %s', (_what, command) => {
    expect(projectDispatcher(emptyPlan()).dispatch(command).status).toBe('applied')
  })
})

/** A plan as an older file may hold it: its longitude is off the globe. */
function planWithStoredBadLongitude(): Project {
  const project = emptyPlan()
  project.site = { ...project.site, latLong: { latitude: 40, longitude: 200 } }
  return project
}

describe('a site stored with a longitude off the globe', () => {
  it('takes a new latitude on the globe beside the stored longitude', () => {
    const project = planWithStoredBadLongitude()

    const outcome = projectDispatcher(project).dispatch(at(41, 200))

    expect(outcome.status).toBe('applied')
    expect(project.site?.latLong).toEqual({ latitude: 41, longitude: 200 })
  })

  it.each<[string, ProjectCommand]>([
    ['a new latitude off the globe', at(95, 200)],
    ['another longitude off the globe', at(40, 190)],
  ])('still refuses %s and keeps the project', (_what, command) => {
    const project = planWithStoredBadLongitude()
    const before = structuredClone(project)

    const rejection = rejectionOfOutcome(projectDispatcher(project).dispatch(command))

    expect(rejection.rule).toBe('site/location')
    expect(project).toEqual(before)
  })
})
