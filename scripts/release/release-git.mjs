import { execFileSync } from 'node:child_process'
import { GIT_OUTPUT_LIMIT_BYTES } from '../policy-check/git-input.mjs'

/**
 * @param {{ cwd: string }} input the root folder of a git repository
 * @returns {import('./publish-release.mjs').ReleaseGit}
 */
export function releaseGit({ cwd }) {
  /** @param {readonly string[]} args */
  const runGit = (args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: GIT_OUTPUT_LIMIT_BYTES })
  return {
    readFileAt: (commit, path) => {
      const found = runGit(['ls-tree', '--name-only', commit, '--', path])
      return found === '' ? undefined : runGit(['show', `${commit}:${path}`])
    },
  }
}
