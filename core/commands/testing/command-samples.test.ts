import { describe, expect, expectTypeOf, it } from 'vitest'
import type { Project } from '../../model/types'
import type { ADD_WALL } from '../handlers/wall-commands'
import type { ProjectCommandMap, ProjectCommandType } from '../project-command-map'
import { COMMAND_SAMPLES } from './command-samples'
import { fullRegistry } from './sample-results'

type Samples = typeof COMMAND_SAMPLES

/** Builds the parameters of each command type from a document. */
type SamplesOfTheMap = {
  [Type in ProjectCommandType]: (project: Project) => ProjectCommandMap[Type]
}

describe('the command samples', () => {
  it('hold one sample for each registered command and none for another type', () => {
    expect(Object.keys(COMMAND_SAMPLES).sort()).toEqual([...fullRegistry().types()].sort())
  })

  it('are keyed by the types of the project map and give the parameters of each type', () => {
    expectTypeOf<keyof Samples>().toEqualTypeOf<ProjectCommandType>()
    expectTypeOf<Samples>().toExtend<SamplesOfTheMap>()
  })

  it('do not compile when a type of the project map has no sample', () => {
    expectTypeOf<Omit<Samples, typeof ADD_WALL>>().not.toExtend<Samples>()
  })
})
