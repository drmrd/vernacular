import { registerPaintCommands, setSurfaceEntries, type SurfaceEntryChange } from './paint-commands'
import { createEmptyProject } from '../../model/factories'
import type { Project } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'

export function projectHolding(paint?: Project['paint']): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return paint === undefined ? project : { ...project, paint }
}

export function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  return new Dispatcher(project, registry)
}

export function change(changes: readonly SurfaceEntryChange[]) {
  return setSurfaceEntries(changes, 'Clad the walls')
}
