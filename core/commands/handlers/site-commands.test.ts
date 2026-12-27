import { describe, expect, it } from 'vitest'
import {
  addObstruction,
  registerSiteCommands,
  removeObstruction,
  setSiteLocation,
  setSiteNorthBearing,
  setSiteTimezone,
} from './site-commands'
import { SITE_TIMEZONE_MESSAGE } from '../../model/site-rules'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject } from '../../model/factories'
import type { Obstruction, Site } from '../../model/site'
import type { Project } from '../../model/types'

const OBSTRUCTION: Obstruction = {
  id: 'tree-1',
  footprint: [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
  ],
  height: 6000,
}

function newProject(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

function projectWithSite(site: Site): Project {
  return { ...newProject(), site }
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerSiteCommands(registry)
  return new Dispatcher(project, registry)
}

describe('setSiteLocation', () => {
  it('records a lat/long', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteLocation({ latitude: 42.36, longitude: -71.06 }))
    expect(project.site?.latLong).toEqual({ latitude: 42.36, longitude: -71.06 })
  })

  it('restores an absent site on undo when none existed before', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setSiteLocation({ latitude: 42.36, longitude: -71.06 }))
    dispatcher.undo()
    expect(project.site).toBeUndefined()
  })
})

describe('setSiteNorthBearing', () => {
  it('records the north bearing in radians', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteNorthBearing(0.5))
    expect(project.site?.northBearing).toBe(0.5)
  })
})

describe('setSiteTimezone', () => {
  it('records an IANA timezone', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteTimezone('America/New_York'))
    expect(project.site?.timezone).toBe('America/New_York')
  })

  it('stores a name without the spaces around it', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteTimezone(' America/New_York '))
    expect(project.site?.timezone).toBe('America/New_York')
  })

  it('refuses a name that no computer knows and changes nothing', () => {
    const sentence = 'The timezone must be a name such as America/New_York or Europe/London'
    const project = projectWithSite({ timezone: 'America/New_York' })
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(setSiteTimezone('Eastern'))

    expect(SITE_TIMEZONE_MESSAGE).toBe(sentence)
    expect(outcome).toEqual({
      status: 'rejected',
      rejection: { rule: 'site/timezone', message: sentence, detail: null },
    })
    expect(project.site).toEqual({ timezone: 'America/New_York' })
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe.each(['', '  '])('setSiteTimezone with "%s"', (blank) => {
  it('removes the timezone, keeps the rest of the site, and undo brings the name back', () => {
    const project = projectWithSite({ northBearing: 0.5, timezone: 'America/New_York' })
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setSiteTimezone(blank))
    expect(project.site).toStrictEqual({ northBearing: 0.5 })
    dispatcher.undo()

    expect(project.site).toEqual({ northBearing: 0.5, timezone: 'America/New_York' })
  })

  it('takes one undo step when it is sent twice', () => {
    const project = projectWithSite({ timezone: 'America/New_York' })
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setSiteTimezone(blank))
    dispatcher.dispatch(setSiteTimezone(blank))
    dispatcher.undo()

    expect(project.site?.timezone).toBe('America/New_York')
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('changes nothing on a site with no timezone', () => {
    const project = projectWithSite({ northBearing: 0.5 })
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setSiteTimezone(blank))

    expect(project.site).toStrictEqual({ northBearing: 0.5 })
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('creates no site on a project that has none', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setSiteTimezone(blank))

    expect(project.site).toBeUndefined()
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('addObstruction', () => {
  it('appends a top-down massing obstruction', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(addObstruction(OBSTRUCTION))
    expect(project.site?.obstructions?.[0]).toEqual(OBSTRUCTION)
  })

  it('removes a named obstruction', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(addObstruction(OBSTRUCTION))
    dispatcher.dispatch(removeObstruction('tree-1'))
    expect(project.site?.obstructions ?? []).toHaveLength(0)
  })
})
