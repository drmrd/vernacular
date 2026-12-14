// scripts/coverage/gate-process.mjs
//
// Runs the unit coverage gate once without the Vite facts and, when an
// exclusion check asks for them, loads the Vite config and runs it again. The
// caller injects the gate, the deps for a set of facts, and the loader.

/** Thrown by a deps whose Vite facts are not loaded yet, to ask the runner to load them. */
export class NEEDS_VITE_FACTS extends Error {}

/**
 * @typedef {{ buildInputs: string[], setupFiles: string[] }} ViteFacts
 */

/**
 * Runs the gate; the Vite facts load only when the first pass asks for them, then the gate runs again.
 * @param {string[]} argv
 * @param {(argv: string[], deps: import('./coverage-gate.mjs').GateDeps) => number} runCoverageGate
 * @param {{ deps: (facts: ViteFacts | undefined) => import('./coverage-gate.mjs').GateDeps, loadViteFacts: () => Promise<ViteFacts> }} wiring
 * @returns {Promise<number>}
 */
export async function runWithLazyViteFacts(argv, runCoverageGate, { deps, loadViteFacts }) {
  try {
    return runCoverageGate(argv, deps(undefined))
  } catch (error) {
    if (!(error instanceof NEEDS_VITE_FACTS)) {
      throw error
    }
    return runCoverageGate(argv, deps(await loadViteFacts()))
  }
}
