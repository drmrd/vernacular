import type { screen } from '@testing-library/react'
import { expect } from 'vitest'
import type { Porch, Project } from '../../../core'
import { textField, typeAndPause } from '../live-inspector-test-support'
import { renderPorch } from './porch-inspector-test-support'

/** A measure field of the porch inspector, and what typing into it does to the porch. */
export interface LivePorchField {
  label: string
  /** The part of the page that holds the field, when another field there has the same label. */
  scope?: () => Pick<typeof screen, 'getByLabelText'>
  text: string
  /** The porch once `text` is applied to it. */
  changed: (porch: Porch) => Porch
  /** A second value for the same field. */
  next: string
}

export function porchOf(project: Project): Porch | undefined {
  return project.floors[0]?.porches?.[0]
}

/** The porch inspector, with what the session shows and what it has committed. */
export function renderLivePorch(porch: Porch) {
  const { session } = renderPorch(porch)
  const shown = () => porchOf(session.getProject())
  const committed = () => porchOf(session.getCommittedProject())
  return { session, shown, committed }
}

/** A porch whose field has applied its first value and still has the edit open. */
export async function porchWithOneValueApplied(porch: () => Porch, field: LivePorchField) {
  const scene = renderLivePorch(porch())
  const input = textField(field.label, field.scope?.())
  const storedText = input.value
  await typeAndPause(input, field.text)
  expect(scene.shown()).toStrictEqual(field.changed(porch()))
  return { ...scene, input, storedText }
}
