// Named states for rung 6 (declare-verify --states, with --fixtures): the
// page as it opens, light and dark, at a laptop and beside Bram's agent pane;
// with the note dialog open; with Batch on and a chip. Baselines live in
// tests/baselines/ (blessed with --bless; re-bless only for a change you meant).
//
//   cd ~/declarelang && npx declare-verify /Users/jonudell/bram-studio/declare/final/app.declare \
//       --states /Users/jonudell/bram-studio/declare/final/tests/states.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/final/tests/fixtures [--bless]

const open = async ({ drive }) => { await drive.settleData(); };

export default [
  { name: "laptop-light", viewport: { width: 1280, height: 800 }, scheme: "light", route: open },
  { name: "laptop-dark", viewport: { width: 1280, height: 800 }, scheme: "dark", route: open },
  { name: "narrow-light", viewport: { width: 760, height: 800 }, scheme: "light", route: open },
  { name: "note-open", viewport: { width: 1280, height: 800 }, scheme: "light",
    route: async ({ drive, page }) => {
      await drive.settleData();
      const notes = await drive.read("app.allNotes");
      const prov = notes.find((x) => x.provisional && x.placed);
      await drive.call("app", "openNote", prov.id);
      await drive.settleMotion();
    } },
  { name: "batch-with-chips", viewport: { width: 1280, height: 800 }, scheme: "light",
    route: async ({ drive, page }) => {
      await drive.settleData();
      await drive.click("app.page.row2.batchRow.batchSwitch");
      await drive.click("app.page.turnsList.0.col.flow.0");
      await drive.click("app.page.turnsList.0.col.flow.2");
      await drive.settleMotion();
    } },
];
