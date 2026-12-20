import { describe, expect, it } from 'vitest'
import {
  CLEAR_SITE_GRADE_ELEVATION,
  clearSiteGradeElevation,
  registerSiteCommands,
  SET_SITE_GRADE_ELEVATION,
  setSiteGradeElevation,
} from './site-commands'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject } from '../../model/factories'
import { resolveGradeElevation } from '../../model/site'
import { RuleError } from '../../model/require-rule'
import type { Project } from '../../model/types'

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
  registerSiteCommands(registry)
  return new Dispatcher(project, registry)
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

function captureFailure(run: () => void): Error {
  try {
    run()
  } catch (error) {
    return error as Error
  }
  throw new Error('expected the command to fail')
}

describe('the rule for the ground level', () => {
  const REFUSED_LEVELS = [
    ['not a number', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['negative infinity', Number.NEGATIVE_INFINITY],
    ['more than 100 m above floor zero', 100_001],
    ['more than 100 m below floor zero', -100_001],
  ] as const

  it.each(REFUSED_LEVELS)('refuses a ground level that is %s with a RuleError', (_name, level) => {
    const project = newProject()
    const failure = captureFailure(() =>
      dispatcherFor(project).dispatch(setSiteGradeElevation(level)),
    )
    expect(failure.cause).toBeInstanceOf(RuleError)
  })

  it.each(REFUSED_LEVELS)(
    'tells the user the limit when the ground level is %s',
    (_name, level) => {
      const failure = captureFailure(() =>
        dispatcherFor(newProject()).dispatch(setSiteGradeElevation(level)),
      )
      expect((failure.cause as Error).message).toBe(
        'The ground level must be a number within 100 m of floor zero.',
      )
    },
  )

  it.each(REFUSED_LEVELS)(
    'leaves the site as it was when the ground level is %s',
    (_name, level) => {
      const project = newProject()
      project.site = { northBearing: 0.5 }
      const before = project.site
      captureFailure(() => dispatcherFor(project).dispatch(setSiteGradeElevation(level)))
      expect(project.site).toBe(before)
      expect(project.site).toEqual({ northBearing: 0.5 })
    },
  )

  it.each([100_000, -100_000])('stores %s, which is exactly 100 m from floor zero', (level) => {
    const project = newProject()
    dispatcherFor(project).dispatch(setSiteGradeElevation(level))
    expect(project.site?.gradeElevation).toBe(level)
  })
})

describe('clearSiteGradeElevation', () => {
  it('removes the stored ground level so the site has no own gradeElevation', () => {
    const project = newProject()
    project.site = { gradeElevation: -900 }
    dispatcherFor(project).dispatch(clearSiteGradeElevation())
    expect(Object.hasOwn(project.site ?? {}, 'gradeElevation')).toBe(false)
  })

  it('keeps the other site fields when it clears the ground level', () => {
    const project = newProject()
    project.site = { northBearing: 0.5, timezone: 'America/New_York', gradeElevation: -900 }
    dispatcherFor(project).dispatch(clearSiteGradeElevation())
    expect(project.site).toEqual({ northBearing: 0.5, timezone: 'America/New_York' })
  })

  it('makes the resolved ground level 0 again', () => {
    const project = newProject()
    project.site = { gradeElevation: -900 }
    dispatcherFor(project).dispatch(clearSiteGradeElevation())
    expect(resolveGradeElevation(project.site)).toBe(0)
  })

  it('restores the stored ground level after one undo', () => {
    const project = newProject()
    project.site = { northBearing: 0.5, gradeElevation: -900 }
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(clearSiteGradeElevation())
    dispatcher.undo()
    expect(project.site).toEqual({ northBearing: 0.5, gradeElevation: -900 })
  })

  it('leaves a project with no site without a site', () => {
    const project = newProject()
    dispatcherFor(project).dispatch(clearSiteGradeElevation())
    expect(project.site).toBeUndefined()
  })

  it('leaves a site with no stored ground level equal to what it was', () => {
    const project = newProject()
    project.site = { northBearing: 0.5 }
    dispatcherFor(project).dispatch(clearSiteGradeElevation())
    expect(project.site).toEqual({ northBearing: 0.5 })
  })

  it('describes the command by its type and no params', () => {
    const command = clearSiteGradeElevation()
    expect({ type: command.type, params: command.params }).toEqual({
      type: CLEAR_SITE_GRADE_ELEVATION,
      params: {},
    })
  })

  it('names the undo step Clear site ground level', () => {
    expect(clearSiteGradeElevation().description).toBe('Clear site ground level')
  })
})

describe('the stored names of the ground level commands', () => {
  it('keeps the exact command type ids that saved histories refer to', () => {
    expect(SET_SITE_GRADE_ELEVATION).toBe('site/set-grade-elevation')
    expect(CLEAR_SITE_GRADE_ELEVATION).toBe('site/clear-grade-elevation')
  })

  it('names the set undo step Set site ground level', () => {
    expect(setSiteGradeElevation(0).description).toBe('Set site ground level')
  })
})
