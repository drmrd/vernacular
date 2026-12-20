import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { porchHandleEditing } from './porch-handles'
import { projectWithPorches } from './porch-inspector-test-support'
import { frontPorch } from './porch-steps-test-support'

describe('the handle names of a porch with north up the plan', () => {
  it('spell each compass side as one word, as the names of its flights do', () => {
    const porch = frontPorch()
    const project = projectWithPorches([porch])

    const handles = porchHandleEditing.handlesOf(project, { kind: PORCH_KIND_ID, id: porch.id })

    expect(handles.map((handle) => handle.label).sort()).toEqual([
      'East edge',
      'North edge',
      'Northeast corner',
      'Northwest corner',
      'South edge',
      'Southeast corner',
      'Southwest corner',
      'West edge',
    ])
  })
})
