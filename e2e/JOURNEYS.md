# Journey coverage

Each user-facing capability of the editor has a journey test that drives the real
assembled application and proves the capability is reachable. The machine-readable
source of truth is `journey-coverage.json`; this file is its readable view.

A capability is `required` once its slice has landed: the integration-acceptance
gate (`pnpm integration:audit`) fails if a `required` capability has no journey
test with the listed title. A `pending` capability is tracked but not yet
enforced; the slice that builds it flips it to `required` in the same change that
adds the journey test.

| Capability                            | Journey test title                                                                                    | Status   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------- |
| draw-wall                             | draws a wall and shows it on the plan                                                                 | required |
| cancel-wall                           | cancels a half-drawn wall with the cancel key                                                         | pending  |
| undo-redo                             | undoes and redoes a wall                                                                              | pending  |
| delete-selection                      | deletes the selected entities                                                                         | pending  |
| switch-floor                          | switches floors and the canvas changes                                                                | pending  |
| edit-color                            | edits a surface color and it applies                                                                  | pending  |
| toggle-three-d                        | toggles between the two- and three-dimensional views                                                  | pending  |
| edit-endpoint                         | re-edits a wall endpoint after placement                                                              | pending  |
| snap-along-wall                       | snaps a new wall onto an existing wall                                                                | pending  |
| opening-host-guard                    | a wall cannot host on an opening                                                                      | pending  |
| donut-room                            | derives a room with an interior void                                                                  | pending  |
| recent-projects                       | switches between two stored projects from the recent list                                             | required |
| project-addresses                     | reloads on a project address and follows Back and Forward across two projects and the Projects page   | required |
| two-projects                          | keeps two projects across a switch from the page, a reload, and the history                           | required |
| failed-open-repair                    | opens a repaired copy of a project that did not open and keeps the stored project unchanged           | required |
| finish-one-room                       | finishes one room and leaves its neighbor alone                                                       | required |
| finish-a-floor-in-strip-wood          | chooses the strip wood floor by its picture and keeps it after a reload                               | required |
| draw-a-roof                           | covers a story with a roof in one undo step, then draws a roof with the pointer and from the keyboard | required |
| draw-a-canted-bay-roof                | draws a hip roof over a canted bay by its corners, against the wall that rises above it               | required |
| type-both-sides-of-a-box-bay          | types a length for each side of a box bay, reads the room at each step, and undoes the last one       | required |
| place-chimney-stack                   | places a chimney stack with a press in one undo step, then places one from the keyboard               | required |
| turn-a-chimney-stack                  | turns a new chimney stack with R, places it, and turns it back with Shift+R in one undo step          | required |
| finish-a-chimney-stack                | chooses the finish of a chimney stack, keeps it across a reload, and restores it with the stack       | required |
| make-a-mansard-roof-in-the-inspector  | picks Mansard in the inspector, edits its break, gives it a deck, and undoes the changes              | required |
| draw-a-porch                          | draws a porch against a wall, adds steps, and reshapes it with a handle                               | required |
| add-porch-steps-where-the-ghost-shows | floats away from the porch, snaps beside an open edge, and adds the flight it shows                   | required |
| add-box-gutters-in-the-inspector      | adds a box gutter to an eave, changes its size and lining, and keeps it after a reload                | required |
| follow-a-typed-measure                | types a chimney width that the plan follows, takes it back with Escape, and undoes it as one step     | required |
| set-the-heights-of-a-floor            | sets the ceiling and story height of a floor, moves the floor above, and undoes each as one step      | required |
| edit-a-house-with-thick-walls         | keeps a door in place while its thick wall is dragged by the start, and undoes the drag as one step   | required |
| choose-the-period-of-a-building       | picks the period of a project, draws a porch in it, and keeps a floor period after a reload           | required |
| clad-a-story-and-a-wall               | clads a story, gives one wall its own cladding, and keeps both after a reload                         | required |
| paper-a-room                          | papers the walls of one room, gives one wall another finish, and takes it back                        | required |
| finish-a-gable                        | gives a gable its own finish and the trim a color, and keeps both                                     | required |
| divide-a-wall                         | adds a wainscot to a room by keyboard, raises it, and keeps it after a reload                         | required |
| clad-a-base                           | adds a base in brick to the outside of a story, and keeps it after a reload                           | required |
| keep-porch-steps-clear-of-a-bay       | moves porch steps clear of a bay window, says so, and refuses an edge with no free place              | required |
| finish-a-porch                        | gives the columns and the roof of a porch their own finishes and keeps them after a reload            | required |
