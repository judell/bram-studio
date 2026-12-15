// The listen page wearing Studio's shell, driven as a person drives it, against
// recorded answers (tests/fixtures: /projects, /query, /transcripts/cuts). Run from
// the Declare checkout:
//   npx declare-verify /path/to/declare/app.declare --assert tests/assert.mjs --fixtures tests/fixtures
// Nothing here reaches Studio's live server: the program's address falls back to its own
// directory when no page set window.STUDIO_API, and the fixtures answer there.
export default async ({ drive, expect, page }) => {
  // The header, as Main.xmlui's AppHeader: the title links home, the picker names the
  // open project with its genre, the three buttons on the right.
  await expect.text("app.shell.header.title", "Bram Studio");
  await expect.attr("app.shell.header.picker", "label", "Volts: Electrotech and infotech · podcast");
  await expect.visible("app.shell.header.askBtn");
  await expect.visible("app.shell.header.newBtn");
  await expect.visible("app.shell.header.settings");
  expect(await page.getByRole("link", { name: "Bram Studio" }).getAttribute("href")).toMatch(/\/$/);

  // The tabs of a podcast project, in the NavPanel's order, with Listen current and the
  // final tab reading "Final audio" since every source is an .mp3. Exports is a
  // screencast's tab and is not there.
  const nav = page.getByRole("navigation", { name: "Pages" });
  await expect(nav.getByRole("link")).toHaveCount(6);
  for (const name of ["Workspace", "Raw transcript", "Final audio", "Final transcript", "Listen", "Manage"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(1);
  }
  await expect(nav.getByRole("link", { name: "Exports" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Final video" })).toHaveCount(0);
  await expect.attr('app.shell.nav.Listen', "here", true);
  await expect.attr('app.shell.nav.Workspace', "here", false);
  await expect.visible('app.shell.nav.Listen.rule');
  await expect.hidden('app.shell.nav.Workspace.rule');
  expect(await page.getByRole("link", { name: "Raw transcript" }).getAttribute("href")).toMatch(/\/raw$/);
  expect(await page.getByRole("link", { name: "Final audio" }).getAttribute("href")).toMatch(/\/final-video$/);
  expect(await page.getByRole("link", { name: "Final transcript" }).getAttribute("href")).toMatch(/\/declare\/final\/$/);
  expect(await page.getByRole("link", { name: "Listen" }).getAttribute("href")).toMatch(/\/declare\/$/);
  expect(await page.getByRole("link", { name: "Manage" }).getAttribute("href")).toMatch(/\/manage$/);

  // The transcript came from the one fetch the shell made: two paragraphs, their speakers,
  // the cut word struck through and unpressable. (inner's first four views are its
  // messages, hidden; the rows follow.)
  await expect.text("app.body.pane.inner.4", "Ada");
  await expect.text("app.body.pane.inner.5", "Grace");
  await expect.attr("app.body.pane.inner.4.flow.3", "cut", true);
  await expect.attr("app.body.pane.inner.4.flow.3", "disabled", true);
  await expect.text("app.body.side", "9 words in 2 paragraphs");
  await expect.text("app.body.side", "1 cuts, 0:00 cut");

  // A word is a seek: the playhead lands on its start.
  await drive.click("app.body.pane.inner.5.flow.0");
  await expect.attr("app", "head", 2.5);

  // Show cuts off hides the cut word.
  await drive.click('app.bar."Show cuts"');
  await expect.hidden("app.body.pane.inner.4.flow.3");
  await drive.click('app.bar."Show cuts"');
  await expect.visible("app.body.pane.inner.4.flow.3");

  // The picker: choosing another project posts /projects/open with its slug, and the
  // button reads the choice. (No server here: the open fails, so nothing waits.)
  await drive.click("app.shell.header.picker");
  await page.getByText("Demo screencast · screencast").click();
  await expect.request("POST", /\/projects\/open$/, { body: { slug: "demo" } });

  // Ask assistant: with no Bram doorway on this page the opener goes to the clipboard,
  // the toast says so, and the ask is logged as the XMLUI header logs it.
  await drive.click("app.shell.header.askBtn");
  await drive.wait(700);
  await expect.text("app.shell.toast", "Bram didn't answer");
  await expect.request("POST", /\/podcast\/log$/, { body: { ev: "ask-say" } });

  // Tab walks the header in reading order: from Ask assistant (pressed above) to New
  // project, Settings, then the first tab, a real link.
  const active = () => page.evaluate(() => {
    const e = document.activeElement;
    return e ? { tag: e.tagName, text: e.textContent, label: e.getAttribute("aria-label"), href: e.getAttribute("href") } : null;
  });
  await drive.tab(1);
  expect((await active()).text).toContain("New project");
  await drive.tab(1);
  expect((await active()).label).toBe("Settings");
  await drive.tab(1);
  const tab = await active();
  expect(tab.tag).toBe("A");
  expect(tab.href).toMatch(/\/$/);

  // Beside Bram's agent pane the window is narrow: the picker gives way, down to 120,
  // and the header's buttons stay in view. (The rung's own layout checks run here too.)
  await drive.device({ width: 700, height: 800 });
  await expect.visible("app.shell.header.settings");
  await expect.visible("app.shell.header.askBtn");
  const w = await drive.read("app.shell.header.picker.width");
  expect(w).toBeGreaterThanOrEqual(120);
  expect(w).toBeLessThanOrEqual(260);
  await expect.visible("app.shell.nav.Manage");
};
