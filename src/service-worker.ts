// Service worker entry. This file is the only consumer of the shell worker modules so the
// build folds them into a single self-contained service-worker.js. The worker globals are
// reached through the narrow ShellWorkerScope interface to avoid pulling the conflicting
// "webworker" TypeScript lib into a project compiled with the DOM lib.
import { startShellWorker, type ShellWorkerScope } from '../storage/service-worker/shell-worker'

// The build stamp script (scripts/build/stamp-service-worker.mjs) replaces this placeholder.
const PRECACHE_MANIFEST_TEXT = '__VERNACULAR_PRECACHE_MANIFEST__'

startShellWorker(self as unknown as ShellWorkerScope, PRECACHE_MANIFEST_TEXT)
