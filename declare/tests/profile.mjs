// A profiling scenario for the listen page: boot (the shell's one fetch, the transcript),
// then the picker opened and another project chosen — what a project switch costs on
// the page's side. Run from the Declare checkout:
//   npx declare-profile /path/to/declare/app.declare --scenario tests/profile.mjs --fixtures tests/fixtures --native
export default async ({ drive, page }) => {
  await drive.click("app.shell.header.picker");
  await page.getByText("Demo screencast · screencast").click();
  await drive.settleData();
};
