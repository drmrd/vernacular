import { createEmptyProject, createFloor } from '../model/factories'
import type { Floor, Project } from '../model/types'

/** The value with it and everything it holds frozen, so a write to it throws. */
export function deepFreeze<Value>(value: Value): Value {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
  }
  return value
}

/** An empty floor of this id and name, with the given fields set on it. */
export function floorWith(id: string, fields: Partial<Floor> = {}): Floor {
  return { ...createFloor(id, { id }), ...fields }
}

/** An empty project on these floors, with a paint map only when one is given. */
export function projectWith(floors: Floor[], paint?: Project['paint']): Project {
  const project: Project = {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    floors,
  }
  return paint === undefined ? project : { ...project, paint }
}
