import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import { floorWith, projectWith } from '../elements/edit-test-support'
import type { ElementRef } from '../elements/element-ref'
import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { bayKind } from './bay-kind'

function bay(id: string, hostWallId: string, position = 4000): Bay {
  return sampleBay({ id, hostWallId, position, width: 1200 })
}

function withoutHosted(project: Project, removed: ElementRef[]): Project {
  const result = bayKind.withoutHosted?.(project, removed)
  if (result === undefined) throw new Error('bayKind has no withoutHosted')
  return result
}

describe('the host of a bay', () => {
  it('is the wall the bay stands on', () => {
    const project = projectWith([floorWith('ground', { bays: [bay('b1', 'south')] })])

    expect(bayKind.hostOf?.(project, 'b1')).toEqual({ kind: 'wall', id: 'south' })
  })

  it('is found on a floor that is not the first', () => {
    const project = projectWith([
      floorWith('ground', { bays: [bay('b1', 'south')] }),
      floorWith('upper', { bays: [bay('b2', 'north')] }),
    ])

    expect(bayKind.hostOf?.(project, 'b2')).toEqual({ kind: 'wall', id: 'north' })
  })

  it('is absent for an id that names no bay', () => {
    const project = projectWith([floorWith('ground', { bays: [bay('b1', 'south')] })])

    expect(bayKind.hostOf).toBeDefined()
    expect(bayKind.hostOf?.(project, 'missing')).toBeUndefined()
  })
})

describe('the bays that a removed wall takes with it', () => {
  const ground = floorWith('ground', {
    bays: [
      bay('on-south', 'south', 2000),
      bay('also-south', 'south', 6000),
      bay('on-north', 'north'),
    ],
  })
  const upper = floorWith('upper', { bays: [bay('upstairs', 'upper-south')] })

  it('are every bay hosted on the wall, and no other', () => {
    const result = withoutHosted(projectWith([ground, upper]), [{ kind: 'wall', id: 'south' }])

    expect(result.floors[0]?.bays?.map((kept) => kept.id)).toEqual(['on-north'])
    expect(result.floors[1]?.bays?.map((kept) => kept.id)).toEqual(['upstairs'])
  })

  it('leave a floor with no bays key when the wall hosted the last of them', () => {
    const result = withoutHosted(
      projectWith([floorWith('ground', { bays: [bay('a', 'south')] })]),
      [{ kind: 'wall', id: 'south' }],
    )

    expect('bays' in (result.floors[0] ?? {})).toBe(false)
  })

  it('are none when the removed elements are not walls, and the project is returned as it was', () => {
    const project = projectWith([ground])

    expect(withoutHosted(project, [{ kind: 'opening', id: 'south' }])).toBe(project)
    expect(withoutHosted(project, [{ kind: 'bay', id: 'on-south' }])).toBe(project)
  })

  it('are none when the removed wall hosts no bay, and the project is returned as it was', () => {
    const project = projectWith([ground])

    expect(withoutHosted(project, [{ kind: 'wall', id: 'east' }])).toBe(project)
  })
})
