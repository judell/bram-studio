// The Final transcript page's interactions, each profiled on its own: a word selected,
// the selection extended with Shift, a word in another turn, a note opened, edited and
// saved, the notes arriving again (what an added note, or an edit's push, costs the
// page), the note deleted, and a provisional step. Each is wrapped in drive.profile,
// so it runs under declare-verify --assert (declare-profile --scenario profiles the
// whole script from boot and refuses a profile inside it). One report per action is
// written to $PROF_OUT/<$PROF_SETUP>-<action>.txt; docs/declare-perf.md's table
// ("The interactions, in three setups") cites them.
//
//   cd ~/declarelang && PROF_OUT=<dir> PROF_SETUP=virt-on \
//     npx declare-verify /Users/jonudell/bram-studio/declare/final/app.declare \
//       --assert /Users/jonudell/bram-studio/declare/final/tests/interactions.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/final/tests/fixtures --boot-budget=40000
//
// The unvirtualized setup is a scratch copy of declare/ (never the checked-in
// program) with `virtualize = false` on the TurnRow at the Table (app.declare, "The
// turns virtualize"), run the same way with PROF_SETUP=virt-off and a larger
// --boot-budget: every one of the ~16,000 chips is built at arrival there.
import fs from "node:fs";
const OUT = process.env.PROF_OUT ?? ".", SETUP = process.env.PROF_SETUP ?? "run";
const save = (name, p) => fs.writeFileSync(`${OUT}/${SETUP}-${name}.txt`, p.text);

export default async ({ drive, expect, page }) => {
  await drive.settleData();
  const notes = await drive.read("app.allNotes");
  const prov = notes.find((x) => x.provisional && x.placed);
  const wid9 = await drive.read("app.page.turnsList.0.col.flow.9.wid");
  const wid3 = await drive.read("app.page.turnsList.0.col.flow.3.wid");

  // 1. select a word (a click on a chip)
  save("select-word", await drive.profile(async () => {
    await drive.click("app.page.turnsList.0.col.flow.3");
    await drive.settleMotion();
  }, { why: true }));
  let sel = await drive.read("app.sel");
  expect(sel && sel.a).toBe(wid3);

  // 2. Shift-extend the selection to a later word of the same turn
  save("shift-extend", await drive.profile(async () => {
    await drive.click("app.page.turnsList.0.col.flow.9", { modifiers: ["Shift"] });
    await drive.settleMotion();
  }, { why: true }));
  sel = await drive.read("app.sel");
  expect(sel && sel.b).toBe(wid9);

  // 3. a word in another turn (replaces the selection)
  save("select-other-turn", await drive.profile(async () => {
    await drive.click("app.page.turnsList.2.col.flow.1");
    await drive.settleMotion();
  }, { why: true }));
  expect((await drive.read("app.sel")).turn).toBe(2);

  // 4. open a note (what the ⓘ does), the provisional one
  save("open-note", await drive.profile(async () => {
    await drive.call("app", "openNote", prov.id);
    await drive.settleMotion();
  }, { why: true }));
  expect(await drive.read("app.noteId")).toBe(prov.id);

  // 5. edit the note: Edit, a new draft, Save (the write's answer is the fixture's)
  save("edit-note", await drive.profile(async () => {
    await drive.set("app", "editing", true);
    await drive.set("app", "draft", "An edited note, for the profile.");
    await drive.call("app", "saveNote");
    await drive.settleData();
    await drive.settleMotion();
  }, { why: true }));

  // 6. the notes arriving again
  save("notes-arrive", await drive.profile(async () => {
    await drive.call("app.notes", "fetch");
    await drive.settleData();
    await drive.settleMotion();
  }, { why: true }));

  // 7. delete the note (the dialog closes, the notes arrive again)
  save("delete-note", await drive.profile(async () => {
    await drive.call("app", "deleteNote");
    await drive.settleData();
    await drive.settleMotion();
  }, { why: true }));
  expect(await drive.read("app.noteId")).toBe(-1);

  // 8. a provisional step, for reference against profile.mjs
  save("prov-step", await drive.profile(async () => {
    await drive.click("app.page.row2.prov.next");
    await drive.settleMotion();
  }, { why: true }));
};
