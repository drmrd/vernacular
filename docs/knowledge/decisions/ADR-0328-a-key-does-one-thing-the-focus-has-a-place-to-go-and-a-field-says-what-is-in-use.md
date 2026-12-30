---
slug: decisions/ADR-0328-a-key-does-one-thing-the-focus-has-a-place-to-go-and-a-field-says-what-is-in-use
title: 'ADR-0328: A key does one thing, the focus has a place to go, and a field says what is in use'
type: decision
tags: [keyboard, focus, accessibility, menus, inspector, editor, commands, site, walls]
related:
  [
    decisions/ADR-0155-keyboard-and-command-model,
    decisions/ADR-0106-modal-focus-trap-and-focus-restore,
    decisions/ADR-0137-wall-construction-profiles,
    decisions/ADR-0146-environment-panel-and-session-contract,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name,
  ]
sourceFiles:
  [
    bridge/react/scene-display-menu.tsx,
    bridge/react/scene-proxy-overlay.tsx,
    core/commands/handlers/site-commands.ts,
    core/commands/handlers/wall-commands.ts,
    core/environment/timezone-offset.ts,
    core/model/site-rules.ts,
    editor/commands/command-palette.tsx,
    editor/commands/editor-commands.ts,
    editor/commands/use-keybindings.ts,
    editor/design-system/held-key.ts,
    editor/design-system/unknown-option.tsx,
    editor/design-system/use-focus-trap.ts,
    editor/design-system/use-menu-button.ts,
    editor/elements/pitch-entry.ts,
    editor/elements/wall/wall-inspector.tsx,
    editor/environment/environment-panel.tsx,
    editor/environment/environment-scenes.tsx,
    editor/library/library-panel.tsx,
    editor/metadata/site-editor.tsx,
    editor/plan/finish-areas-section.tsx,
    editor/plan/handle-diagram.tsx,
    editor/plan/keyboard-guard.ts,
    editor/plan/plan-overlay.tsx,
    editor/plan/selection-key-actions.ts,
    editor/plan/snap-panel.tsx,
    editor/plan/underlay-menu.tsx,
  ]
status: current
updated: 2026-12-29
---

# ADR-0328: A key does one thing, the focus has a place to go, and a field says what is in use

## Status

Current. It adds to [[ADR-0155-keyboard-and-command-model]], [[ADR-0137-wall-construction-profiles]],
and [[ADR-0146-environment-panel-and-session-contract]]. The build plan is
`docs/plans/2026-12-24-correct-keys-focus-and-fields.md`.

## Context

Twelve reports from a search for defects, a thirteenth about the undo keys, and issue #1696 describe
places where the editor does more than the user asked or shows something that is not true. They fall
into three groups.

- One key press did two things. Enter in the command palette ran the command and then pressed the
  button that the focus went back to. Escape in an open menu closed the menu and also cleared the
  selection or canceled a wall run.
- The focus fell to the page, where the next key belongs to the plan. A user who renamed a saved
  scene typed into nothing, and Backspace deleted the selected wall.
- A field showed a value that nothing used: a wall thickness that the construction profile replaces,
  a timezone that no computer knows, or the first choice of a list in place of a stored one that the
  list does not hold.

## Decision

1. **A form that opens takes the focus, and its opener gets it back.** The text of a rename field is
   selected when the field opens. Saving or canceling puts the focus on the button that opened the
   form. A rename that ends because another floor became active leaves the focus where the user put
   it.

2. **Enter in the palette ends in the palette.** The key press goes no further than the search field.
   The focus still returns to where it was before the palette opened.

3. **The pressed item of the library belongs to the furniture tool.** Enter on it places the piece at
   the marker on the plan with the angle it was turned to, as Enter does on the pressed button of
   another tool. Choosing the item that is armed already keeps that angle.

4. **Escape in an open menu closes the menu and does nothing else.** The focus goes to the button of
   the menu. A choice in the menu puts it there too, before the choice acts, so that a dialog or a
   form that the choice opens can take it and give it back. The Underlay flyout follows the same rule
   and takes the focus when it opens. When the focus is outside a menu, Escape belongs to whatever
   has the focus. An Escape that belongs to an input method closes nothing.

5. **A timezone is stored only when it is known.** An empty one, or one of spaces, removes the
   timezone. Spaces around a name are dropped. Any other name that the computer does not know is
   refused by the command (rule `site/timezone`), and the field keeps the text with a sentence that
   gives two examples. The name is stored as it was typed, with no change of case. A stored name that
   is not known stays in the file and counts as a broken rule when the project opens.

6. **The Environment panel says each time that it estimates the time.** That covers a stored name
   that is not known, which the notice repeats, and the panel no longer lists such a name as the
   timezone in use. An offset with seconds, as the local times before standard time have, is read and
   rounded to the minute.

7. **An entity list remembers the element and not its place.** The label, the tab stop, and the arrow
   keys follow the element through a delete, an undo, and a redo, in the plan and in the 3D view.

8. **When the focused entry goes, the focus goes to a neighbor.** That is the next element of the
   list, or the one before when there is no next. With an empty list it is the plan itself, and so it
   is when the list now holds only other elements, as after an undo that removes the active floor. In
   the 3D view the group of its entries takes the place of the plan. When the button of a handle
   goes, the focus goes to the entry of its element, or to the neighbor if the element went too. This
   holds however the element was removed. An element that comes back does not take the focus. A focus
   that the user has moved elsewhere is never taken.

9. **A delete is spoken.** The live region says "Deleted Wall 1", or "Deleted 3 elements". It names
   only what the delete took. An element that an undo had removed before is still in the selection and
   does not count, and a delete that was refused says nothing. The sentence is spoken only while Select
   is armed. The feedback of another armed tool holds its own work, such as the corners of a roof
   outline, and a sentence from elsewhere would replace it.

10. **A list shows a stored choice that it does not hold.** It reads
    "Unknown (door-from-a-plugin)", with the stored id in parentheses, after the known choices.
    Nothing is stored until the user picks another one. A known type that the list leaves out only
    here, such as a garden window on a bay facet, shows its own name. This adds to the rule for bay
    types, which showed the bare id.

    All lists use this one wording. A stored period reads "Unknown (modern)" and a stored porch
    material "Unknown (slate)", each after the known choices. ADR-0304 and ADR-0302 gave these two
    lists a text of their own at first. The project owner ruled on 29 December 2026 that every list
    says the same. The "Base floor" list of a chimney follows the rule too, when its stored floor is
    not in the project. It used to read "Floor not found". The texture choices keep "Unavailable
    image". They are radio buttons for picture files, the file is what is missing, and its stored id
    is a long hash that tells the user nothing.

11. **A chord goes to the editor unless a text field has the focus.** A chord is Cmd or Ctrl without
    Alt, with a key that is one printable character other than Space. In a list, a checkbox, a radio
    button, or a slider it undoes, redoes, saves, copies, and opens the palette. Backspace, Delete,
    Escape, Tab, the arrows, Home, End, Enter, and Space stay with the control, also with Cmd or Ctrl,
    as do all keys without a modifier. The one exception is the Escape that ADR-0155 already takes
    from a toggle. Several tools read Backspace and Escape without looking at the modifiers, so a list
    that passed them on would take back a wall segment or cancel the run.

12. **Marked text is copied by the browser.** When text on the page is marked, Cmd+C or Ctrl+C is left
    alone, whatever is selected on the plan. An entry of the plan list that has the focus takes the
    key back for the plan, and so does an entry of the 3D list. A press on the plan or in the 3D view
    drops the marking, because the browsers keep it, and a drag there marks no text.

13. **The thickness of a wall with a known construction profile is read only.** The field shows the
    thickness that is drawn and says that the construction profile sets it. The command refuses a
    typed thickness for such a wall (rule `wall/thickness-from-profile`). With a profile that is not
    known, the stored thickness is what is drawn, so the field stays open.

14. **The catch radius is stored at Enter or blur.** It can be emptied while it is typed. An empty
    field goes back to the last number, and so does Escape. A number below the smallest radius
    becomes the smallest one, and the field shows it.

15. **A pitch can be typed as it is written.** `6/12`, `6:12`, `6 in 12`, `35°`, and `35 deg` are read
    in both unit systems. A text that is no pitch gets a sentence that says what to type. The sentence
    about the range is kept for a number that is out of range, which a negative one is.

16. **A held key does one thing.** The keyboard repeats a key that is held down, and only the first
    press counts. A repeated Enter presses nothing in a menu, a rename form, the palette, or a dialog,
    so the Enter that opens a dialog does not also answer it. After an Enter or an Escape is heard in
    a dialog, its repeats reach nothing until the key is released, also when the key has closed the
    dialog and the focus is back on the button that opened it. A fresh press ends the hold too,
    because the page is not told of a release outside its window. The buttons that get the focus back
    from a menu, from the rename form of a floor or a scene, or from the Display panel of the 3D view
    ignore a repeated Enter and keep the repeat of an Escape off the selection and the wall run.
    In the finish areas a repeated Enter presses nothing: when a corner is removed, the focus goes to
    the Remove button of the one before it. On the diagram of a wall or a ceiling, a held Delete,
    Enter, or Escape acts once, and a held arrow goes on moving.

## Alternatives considered

- **Close the palette without moving the focus, or move it a moment later.** Without the move the
  focus falls to the page. A delay leaves a gap in which a quick key goes to the page. Rejected for
  stopping the key press.
- **Pick the timezone from a list.** The browser can list about 400 names. This would be a better
  control, and it needs its own design with a search. The refusal is needed with it as well, since
  a command can come from elsewhere. Left for later.
- **Clear an unknown timezone when the project opens.** That would drop user data without a word.
  Rejected.
- **Let a typed thickness remove the construction profile.** The wall would lose its layers because of
  a number. Once there is a control for the profile (issue #1413), choosing no profile there will be
  the clear way to do it. Rejected.
- **Hide the thickness of a wall with a profile.** The number is useful, and the empty place would
  raise the question that the notice answers. Rejected.
- **Give the focus back to an element that undo restores.** The user has moved on and may be in a
  field by then. Rejected; issue #1696 asks for the same.
- **Send only undo and redo from a list to the editor.** The reason they were held back holds for no
  chord: none of these controls uses one. Rejected.

## Consequences

- A new menu gets its Escape and its focus from `useMenuButton`, and a new rename form from the
  shared hooks in `editor/design-system`.
- A new dialog gets the rule for a held key from `useFocusTrap`. The Display panel has its own copy of
  the rule for its button, because `bridge/` does not import from `editor/`.
- A new list of stored choices has to show an unknown one, with the shared option.
- A test that only checks that a menu is closed proves half of the rule. It has to check that the
  selection or the wall run is still there.
- A project with a misspelled timezone now opens with the notice about problems that need attention.

## Known limits

- `EST` and `MST` are names that a computer knows. They are fixed offsets with no summer time, so a
  user who types one gets the winter offset all year.
- Which names are known depends on the browser. A very new name can be refused by an old one.
- In the 3D view an element also leaves the list when it goes out of the picture. The focus then
  moves to a neighbor in the same way.
- A delete while another tool is armed does not name what it took. The live region says "Selection
  cleared", or keeps the sentence of the tool if there is one.
- Cut does not say what it took. It shares the focus rule but not the sentence of decision 9.

## References

- `docs/plans/2026-12-24-correct-keys-focus-and-fields.md`
- Issues #1413, #1521, #1522, and #1696.
