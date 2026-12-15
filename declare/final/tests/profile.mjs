// The scenario declare-profile runs after boot: the actions main's traces
// measured on the XMLUI page. Each is wrapped in drive.profile so its own
// turn count and cost are printed, then the whole run's report follows.
//
//   cd ~/declarelang && npx declare-profile /Users/jonudell/bram-studio/declare/final/app.declare \
//       --native --scenario /Users/jonudell/bram-studio/declare/final/tests/profile.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/final/tests/fixtures
//
// main's figures: an Accept at 26 notes cost 4.6 s of script time per click
// (xs-trace 20261211T065605, before provisional-stepper-rows-once); before
// transcript-lists-own-their-scroll each Accept re-rendered 8,000 components
// eight times over (FinalTranscript.xmlui, lines 525–531).

export default async ({ drive, expect, page }) => {
  await drive.settleData();
  const notes = await drive.read("app.allNotes");
  const prov = notes.find((x) => x.provisional && x.placed);

  // a provisional step: the stepper lands a turn at the top
  await drive.click("app.page.row2.prov.next");
  await drive.settleMotion();

  // a find step: the needle applies, the count shows, the match's turn lands
  await drive.click("app.page.row2.findBar.field");
  await drive.type("energy");
  await drive.wait(250);
  await drive.click("app.page.row2.findBar.nextBtn");
  await drive.settleMotion();

  // an Accept: the dialog's button, the write, and the notes arriving again
  // (the fixture answers the refetch with the same 69 notes, so the rows
  // recolour from the same data: the cost of an Accept's settle, not less)
  await drive.call("app", "openNote", prov.id);
  await drive.settleMotion();
  await page.getByRole("dialog").getByRole("button", { name: "Accept", exact: true }).click();
  await drive.settleData();
  await drive.settleMotion();
  await drive.key("Escape");
  await drive.settleMotion();
};
