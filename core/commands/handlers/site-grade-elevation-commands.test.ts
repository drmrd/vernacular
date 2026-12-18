import { describe, expect, it } from 'vitest'
import {
  registerSiteCommands,
  SET_SITE_GRADE_ELEVATION,
  setSiteGradeElevation,
} from './site-commands'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import { createEmptyProject } from '../../model/factories'
import type { Project } from '../../model/types'

function newProject(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

function dispatcherFor(project: Project): Dispatcher<Project> {
  const registry = new CommandRegistry<Project>()
  registerSiteCommands(registry)
  return new Dispatcher<Project>(project, registry)
}

describe('setSiteGradeElevation', () => {
  it('stores the ground level on a project that has no site', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteGradeElevation(-900))
    expect(project.site).toEqual({ gradeElevation: -900 })
  })

  it('keeps the other site fields when it stores the ground level', () => {
    const project = newProject()
    project.site = { northBearing: 0.5, timezone: 'America/New_York' }
    dispatcherFor(project).dispatch(setSiteGradeElevation(-900))
    expect(project.site).toEqual({
      northBearing: 0.5,
      timezone: 'America/New_York',
      gradeElevation: -900,
    })
  })

  it.each([0, 1200])('stores %s as given', (level) => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteGradeElevation(level))
    expect(project.site?.gradeElevation).toBe(level)
  })

  it('leaves the project with no site after one undo when it had none', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setSiteGradeElevation(-900))
    dispatcher.undo()
    expect(project.site).toBeUndefined()
  })

  it('restores the first ground level after one undo of a second set', () => {
    const project = newProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setSiteGradeElevation(-900))
    dispatcher.dispatch(setSiteGradeElevation(600))
    dispatcher.undo()
    expect(project.site).toEqual({ gradeElevation: -900 })
  })

  it('describes the command by its type and the level it sets', () => {
    const command = setSiteGradeElevation(-900)
    expect({ type: command.type, params: command.params }).toEqual({
      type: SET_SITE_GRADE_ELEVATION,
      params: { gradeElevation: -900 },
    })
  })
})
