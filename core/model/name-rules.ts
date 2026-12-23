import { requireRule } from './require-rule'

/** Whether the name shows nothing: it is empty or holds only spaces. */
export function isBlankName(name: string): boolean {
  return !/\S/.test(name)
}

/** Requires a name that shows something, for a project, a floor, or an environment scene. */
export function requireName(name: string): void {
  requireRule(!isBlankName(name), 'name/not-empty', 'A name must not be blank')
}
