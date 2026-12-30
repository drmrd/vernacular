import {
  BUILTIN_ELEMENT_KINDS,
  CommandRegistry,
  Dispatcher,
  NO_CHANGES,
  contentHashesIn,
  createSceneGraphDeriver,
  projectChangeReader,
  registerAllProjectCommands,
  type DispatchOutcome,
  type HistoryEntry,
  type ProjectCommand,
  type ProjectCommandMap,
  type Project,
  type SceneGraph,
} from '../../core'
import type { SessionChange } from './session-change'
import { keepTransactions } from './transaction'
import type { Transaction } from './transaction'

/**
 * The dispatch boundary: the only session-layer entry point through which the
 * model changes. Consumers dispatch commands; they do not mutate the project
 * directly. Subscribers are told what changed after each operation that changes the project.
 */
export interface EditorSession {
  /** Runs the command and returns what it changed. A command that changes nothing is `unchanged`. */
  dispatch(command: ProjectCommand): DispatchOutcome
  /** Applies the commands as one undo step, or none of them. */
  transact(description: string, commands: readonly ProjectCommand[]): DispatchOutcome
  /** Opens a transaction: its steps show at once and its commit is one undo step. */
  beginTransaction(description: string): Transaction
  /** Ends the open transaction as one undo step. With none open, it changes nothing. */
  commitChangeInProgress(): void
  /** Takes back the newest step and returns what that changed, or `unchanged` with no step. */
  undo(): DispatchOutcome
  /** Puts back the step that was undone last and returns what that changed. */
  redo(): DispatchOutcome
  /** The newest step that was not taken back, or none while the open transaction holds a step. */
  standingStep(): HistoryEntry | undefined
  /**
   * Takes the standing step back as a new step, which undo reverts, and returns what that changed.
   * For any other step it is `unchanged` and leaves the open transaction alone.
   */
  revert(step: HistoryEntry): DispatchOutcome
  /** Reports whether there is a dispatched command available to undo. */
  canUndo(): boolean
  /** Reports whether there is an undone command available to redo. */
  canRedo(): boolean
  /**
   * Leaves nothing to redo, for a caller that took back its own step for good. The project stays as
   * it is, so no subscriber is told.
   */
  forgetUndone(): void
  /**
   * Returns the current project as a read-only view. The reference is live: it
   * reflects later mutations rather than being a point-in-time snapshot. Callers
   * must not mutate it; all changes flow through dispatch.
   */
  getProject(): Readonly<Project>
  /**
   * The project without the open transaction. While none is open this is the live object of
   * `getProject`, so a caller that keeps it across a wait takes `committedSnapshot` instead.
   */
  getCommittedProject(): Readonly<Project>
  /**
   * The content hash of every asset that the project names, with and without the open transaction,
   * or that an undo or a redo can bring back.
   */
  heldAssetHashes(): ReadonlySet<string>
  /**
   * Returns the derived scene graph, memoized by an internal version so the
   * reference is stable between mutations. This makes it safe to use directly
   * as a `useSyncExternalStore` snapshot.
   */
  getSceneGraph(): SceneGraph
  /** Registers a change listener. Returns an unsubscribe function. */
  subscribe(listener: ChangeListener): () => void
}

type ChangeOrigin = Pick<SessionChange, 'fromHistory'>

const FROM_HISTORY: ChangeOrigin = { fromHistory: true }

export function createEditorSession(project: Project): EditorSession {
  const dispatcher = createProjectDispatcher(project)
  const notifier = createChangeNotifier()
  const sceneGraph = createMemoizedSceneGraph(project)

  const announced = (outcome: DispatchOutcome, origin: ChangeOrigin = {}): DispatchOutcome => {
    if (outcome.status === 'applied') {
      sceneGraph.invalidate()
      notifier.notify({ working: outcome.changes, committed: outcome.changes, ...origin })
    }
    return outcome
  }

  const transactions = keepTransactions(dispatcher, {
    stepped(changes) {
      sceneGraph.invalidate()
      notifier.notify({ working: changes, committed: null })
    },
    committed: (changes) => notifier.notify({ working: NO_CHANGES, committed: changes }),
  })
  // Every write outside a transaction commits the open one through the keeper first: dispatch,
  // transact, undo, and redo do it here, and beginTransaction and commitChangeInProgress in the
  // keeper. The dispatcher also commits an open transaction before a write, but silently: a path
  // that skipped the keeper would leave subscribers, autosave, and the saved mark unaware of it.
  // Revert is the exception, since it never has an uncommitted change to announce.
  const afterCommit = (write: () => DispatchOutcome, origin?: ChangeOrigin): DispatchOutcome => {
    transactions.commitOpen()
    return announced(write(), origin)
  }

  return {
    dispatch: (command) => afterCommit(() => dispatcher.dispatch(command)),
    transact: (description, commands) =>
      afterCommit(() => dispatcher.transact(description, commands)),
    beginTransaction: transactions.begin,
    commitChangeInProgress: transactions.commitOpen,
    undo: () => afterCommit(() => dispatcher.undo(), FROM_HISTORY),
    redo: () => afterCommit(() => dispatcher.redo(), FROM_HISTORY),
    ...historyMethods(dispatcher, announced),
    getProject: () => project,
    getCommittedProject: () => dispatcher.committed(),
    heldAssetHashes: () => hashesHeldBy(project, dispatcher),
    getSceneGraph: sceneGraph.get,
    subscribe: notifier.subscribe,
  }
}

function hashesHeldBy(
  project: Project,
  dispatcher: Dispatcher<Project, ProjectCommandMap>,
): ReadonlySet<string> {
  return contentHashesIn([project, dispatcher.committed(), ...dispatcher.recordedValues()])
}

/**
 * A revert needs no commit first: the dispatcher refuses it while the open transaction holds a step.
 */
function historyMethods(
  dispatcher: Dispatcher<Project, ProjectCommandMap>,
  announced: (outcome: DispatchOutcome, origin: ChangeOrigin) => DispatchOutcome,
): Pick<EditorSession, 'standingStep' | 'revert' | 'canUndo' | 'canRedo' | 'forgetUndone'> {
  return {
    standingStep: () => dispatcher.standingStep(),
    revert: (step) => announced(dispatcher.revert(step), FROM_HISTORY),
    canUndo: () => dispatcher.canUndo(),
    canRedo: () => dispatcher.canRedo(),
    forgetUndone: () => dispatcher.forgetUndone(),
  }
}

function createProjectDispatcher(project: Project): Dispatcher<Project, ProjectCommandMap> {
  return new Dispatcher(project, createCommandRegistry(), {
    readChanges: projectChangeReader(BUILTIN_ELEMENT_KINDS),
  })
}

function createCommandRegistry(): CommandRegistry<Project, ProjectCommandMap> {
  return registerAllProjectCommands(
    new CommandRegistry<Project, ProjectCommandMap>(),
    BUILTIN_ELEMENT_KINDS,
  )
}

type ChangeListener = (change: SessionChange) => void

interface ChangeNotifier {
  subscribe(listener: ChangeListener): () => void
  notify(change: SessionChange): void
}

function createChangeNotifier(): ChangeNotifier {
  const listeners = new Set<ChangeListener>()
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    notify(change) {
      for (const listener of listeners) {
        listener(change)
      }
    },
  }
}

interface MemoizedSceneGraph {
  get(): SceneGraph
  invalidate(): void
}

/**
 * Memoizes the derived scene graph by a version counter so `get` returns a
 * referentially stable snapshot between mutations (required by
 * useSyncExternalStore). `invalidate` is called on each change event.
 */
function createMemoizedSceneGraph(project: Project): MemoizedSceneGraph {
  const derive = createSceneGraphDeriver(BUILTIN_ELEMENT_KINDS)
  let version = 0
  let snapshot = derive(project)
  let snapshotVersion = version

  return {
    get() {
      if (snapshotVersion !== version) {
        snapshot = derive(project)
        snapshotVersion = version
      }
      return snapshot
    },
    invalidate() {
      version += 1
    },
  }
}
