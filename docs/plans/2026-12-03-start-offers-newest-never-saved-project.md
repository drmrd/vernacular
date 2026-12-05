# Start Offers the Newest Never-Saved Project Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each task runs as one red-green-blue cycle through the `test-author`, `implementer`, `clean-code-reviewer`, and `refactorer` agents.

**Goal:** At start, open the never-saved project when its newest snapshot is not older than the latest index record's `lastUsedAt` (issue #1245).

**Architecture:** The workspace lookup of never-saved projects returns each id with the time of its newest snapshot. `startProject` compares that time with the latest record's time of use and opens the newer one.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/specs/2026-12-03-start-offers-newest-never-saved-project.md`

## Global Constraints

- Layering: `session/` imports no React, no Three.js, no DOM global. `storage/` types reach `session/` through `storage/index.ts`.
- `startProject` never rejects.
- A tie goes to the never-saved project.
- ESLint limits: 40-line functions, 300-line files, at most 3 parameters, no magic numbers.
- Conventional Commits; no em-dashes in new text; US spelling.

## Review Focus

1. A latest record whose `lastUsedAt` does not parse (`Date.parse` gives `NaN`): treat as no time of use, so the never-saved project opens. Pinned in Task 2.
2. A never-saved project whose only snapshot has no timestamp in its name: it has no time and no copy that counts, so the start leaves it out and the latest record opens. Pinned in Task 2.
3. A latest record of a folder project that is older than the never-saved snapshot: the never-saved project opens. Pinned in Task 2.
4. The lookup rejects while records exist: the latest record opens and the existing warning is logged. Pinned in Task 2.
5. A never-saved project whose recovered copy is newer than its rolling snapshots: its time is the recovered copy's timestamp (already the rule of `newestSnapshotTime`). Pinned in Task 1.

---

### Task 1: The lookup returns each never-saved project with its time

**Files:**

- Modify: `storage/project-files/project-files.ts` (interface method and its doc comment; add the `RecoverableProject` type)
- Modify: `storage/project-files/workspace-files.ts`
- Modify: `storage/documents/document-store.ts`
- Modify: `storage/index.ts` (export the type), and the call in `session/flows/start.ts` (rename only, no rule change)
- Test: `storage/project-files/workspace-files.test.ts`, `storage/project-files/workspace-files-lookup-warning.test.ts`, `storage/documents/document-store.test.ts`

**Interfaces:**

- Produces: `interface RecoverableProject { readonly id: string; readonly newestSnapshotAt: number }` and `recoverableProjects(): Promise<RecoverableProject[]>` on `ProjectFiles` (replacing `recoverableIds()`), `WorkspaceFiles`, and `DocumentStore`. Order unchanged: oldest first, id ascending on a tie. Exclusions and warnings unchanged.

- [ ] **Step 1 (RED): Retrofit every existing `recoverableIds()` call in the three test files to `recoverableProjects()`, mapping to ids where the test asserts only order. Add `gives each never-saved project with the time of its newest snapshot`: two projects with snapshots at known times; expect `[{ id: 'older', newestSnapshotAt: <t1> }, { id: 'newer', newestSnapshotAt: <t2> }]`. Add `gives the time of a recovered copy that is newer than the rolling snapshots`.**
- [ ] **Step 2: Run `pnpm vitest run storage/project-files storage/documents/document-store.test.ts`. Expected: FAIL (missing `recoverableProjects`).**
- [ ] **Step 3 (GREEN): Rename and reshape in the files listed above. `startProject` maps the entries to their ids and keeps today's rule.**
- [ ] **Step 4: Run the same command plus `pnpm typecheck`. Expected: PASS.**
- [ ] **Step 5: Commit `test:`, then `fix:`, then BLUE review (Opus: storage) and `refactor:` or an empty marker.**

Tasks 1 and 2 landed as one cycle, because the rename forces an edit in `session/flows/start.ts` and `green:proof` needs a RED test for each added line.

### Task 2: The start opens the project with the newest activity

**Files:**

- Modify: `session/flows/start.ts`
- Test: `session/flows/start.test.ts`

**Interfaces:**

- Consumes: `recoverableProjects()` and `RecoverableProject` from Task 1, through `ports.workspace`.

- [ ] **Step 1 (RED): Add to `session/flows/start.test.ts`, each expecting the request `id` (and `location`):**
  - `gives the never-saved project whose snapshot is newer than the latest record`
  - `gives the latest record when it was used after the newest never-saved snapshot`
  - `gives the never-saved project when its snapshot time equals the latest record's time of use`
  - `gives the never-saved project when the latest record has no time of use`
  - `gives the never-saved project when the latest record's time of use does not parse`
  - `gives the latest record over a never-saved project whose snapshot has no time`
  - `gives the never-saved project over an older folder record`
  - `gives the latest record and warns when the lookup of never-saved projects fails`
- [ ] **Step 2: Run `pnpm vitest run session/flows/start.test.ts`. Expected: the new tests that expect the never-saved project FAIL; the others may pass already.**
- [ ] **Step 3 (GREEN): In `startProject`, read the latest record and the last entry of the lookup. Open the entry when the record is absent, or when `Date.parse(record.lastUsedAt)` is not greater than `entry.newestSnapshotAt` (an absent or unparsable time counts as not greater). Otherwise keep today's behavior for the record. Update the doc comment.**
- [ ] **Step 4: Run the same command plus `pnpm typecheck`. Expected: PASS.**
- [ ] **Step 5: Commit `test:`, then `fix:`, then BLUE review (Opus: session) and `refactor:` or an empty marker.**

### Task 3: Documents

- [ ] Knowledge curator updates the start bullet of ADR-0240 to the rule of the spec and checks ADR-0188. Commit `docs:`.
