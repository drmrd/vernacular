# Start offers the newest never-saved project

Issue: #1245. Approved by the owner on 3 December 2026.

## Intent

A project that was never saved has recovery snapshots but no record in the project index. Today the
start looks at such projects only when the index is empty. When saved projects exist, the start
opens the record used last, and a never-saved project with newer work is not offered. A crash
before the first save then hides that work at the next start.

The start should open the project with the newest activity, saved or not.

## Rule

The owner chose "newest activity wins" over "unsaved work always wins". Under the second rule, an
old, abandoned draft would take over every start until its recovery prompt is answered.

The start compares two moments:

- the `lastUsedAt` of the latest index record (set at each open and each save), and
- the newest snapshot time of the newest never-saved project, in milliseconds.

The start opens the never-saved project when:

- the index holds no record, or
- the latest record has no `lastUsedAt`, or
- `Date.parse(lastUsedAt)` is not later than the snapshot time. A tie goes to the never-saved
  project, because its work is the one at risk.

Otherwise the start opens the latest record, as it does today. Both moments come from the same
clock (`ports.now()` and the snapshot timestamp).

Only a never-saved project that holds a copy that restores takes part. That means a rolling
snapshot with a timestamp in its name, or a non-empty recovered copy, whose bytes decode. A
project whose copies are all empty or do not decode is passed over, and its files stay on disk. A
copy that cannot be read gives no verdict on its bytes, so that project stays in the choice when a
timestamped rolling snapshot gives it a time. A project with only recovered copies whose read
rejects has no time and is left out with one warning. A snapshot name with no timestamp does not
give the project a time, so a project with only such snapshots is left out silently. The one
warning fires only when a read or a listing rejects and no rolling snapshot gives a time.

When the lookup of never-saved projects fails, the start logs the existing warning and opens the
latest record, or a new project when the index is empty. The start promise still never rejects.

## Shape of the change

- The workspace lookup returns each never-saved project with its time, not only its id:
  `recoverableProjects(): Promise<RecoverableProject[]>`, where a `RecoverableProject` is
  `{ id: string; newestSnapshotAt: number }`. It replaces `recoverableIds()`. Order stays as it is:
  oldest first, id ascending on a tie. The exclusions are those of the Rule section.
- `ProjectFiles` and `DocumentStore` pass the entries through.
- `startProject` in `session/flows/start.ts` applies the rule above.

## Approaches considered

1. Return the time with each id from the existing lookup (chosen). One directory walk gives the
   start both the order and the time.
2. Keep `recoverableIds()` and add a second lookup for the time of one id. This walks the
   snapshots twice and splits one question across two calls.
3. Have the start ask each never-saved project's snapshot store directly. This would put knowledge
   of the storage layout in the session layer.

## Non-goals

- The projects page and the recovery prompt do not change.
- Crash copies of saved projects are out of scope; their recovery already runs at open.
- A never-saved project that loses the comparison is not offered at start. Its snapshots stay on
  disk, and a later start offers it when it is the newest. A project passed over because no copy
  of it restores is not offered either, and its files stay on disk too.

## Documents

ADR-0240 describes how the start picks among never-saved projects. Its start bullet gets updated
to the rule above. ADR-0188 is checked for a statement that the start opens only the latest record.
