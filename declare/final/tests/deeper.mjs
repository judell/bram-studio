// The Deeper bars (skill/SKILL.md § Checking): the long list scrolls from end
// to end by the wheel and by its scrollbar, the window resizes, every control
// has a name for a screen reader, and Tab moves in reading order. Against the
// fixtures, as assert.mjs.
//
//   cd ~/declarelang && npx declare-verify /Users/jonudell/bram-studio/declare/final/app.declare \
//       --assert /Users/jonudell/bram-studio/declare/final/tests/deeper.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/final/tests/fixtures

export default async ({ drive, expect, page }) => {
  await drive.settleData();
  const n = (await drive.read("app.turns")).length;
  expect(n).toBe(160);

  // ── end to end by the wheel: the last turn is reached, and the first again
  for (let i = 0; i < 80 && (await drive.read("app.list.lastVisibleRow")) < n - 1; i++) {
    await drive.wheel("app.page.turnsList", 1600);
  }
  expect(await drive.read("app.list.lastVisibleRow")).toBe(n - 1);
  for (let i = 0; i < 80 && (await drive.read("app.list.firstVisibleRow")) > 0; i++) {
    await drive.wheel("app.page.turnsList", -1600);
  }
  expect(await drive.read("app.list.firstVisibleRow")).toBe(0);

  // ── by the scrollbar: grab the thumb (classic bars are drawn in a behavior run)
  const box = await page.evaluate(() => {
    const list = window.__declare.find("app.page.turnsList");
    const el = list.element ?? list.dom ?? null;
    const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
  });
  if (box) {
    await page.mouse.move(box.x + box.w - 6, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w - 6, box.y + box.h - 12, { steps: 20 });
    await page.mouse.up();
    await drive.settleMotion();
    expect(await drive.read("app.list.lastVisibleRow")).toBeGreaterThan(n / 2);
  }
  await drive.call("app", "land", 0, "test");
  await drive.settleMotion();

  // ── the window resizes: the page keeps its rows and the list its room
  await drive.device({ width: 900, height: 700, touch: false });
  await drive.settleData();
  expect((await drive.read("app.turns")).length).toBe(160);
  await expect.visible("app.page.turnsList");
  expect(await drive.read("app.page.turnsList.height")).toBeGreaterThan(200);
  await expect.visible("app.page.turnsList.0.col.flow.0");
  await drive.device({ width: 1280, height: 800, touch: false });
  await drive.settleData();

  // ── names for a screen reader: every button and field on the page has one
  const unnamed = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("button, [role=button], input, textarea, [role=switch], [role=searchbox], [role=textbox], a[href], [role=link]")) {
      if (el.closest("[aria-hidden=true]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const name = el.getAttribute("aria-label") || el.getAttribute("title") || (el.labels && el.labels[0] && el.labels[0].textContent) || el.textContent || el.getAttribute("placeholder");
      if (!name || !name.trim()) out.push(el.tagName + "." + (el.className || "") + "#" + (el.id || ""));
    }
    return out;
  });
  expect(unnamed).toEqual([]);

  // ── Tab walks the top row in reading order: Make, then along to Find
  await drive.click("app.page.row1.makeBtn", { force: true }).catch(() => {});
  await page.getByRole("button", { name: "Delete this version", exact: true }).focus();
  await expect(page.getByRole("button", { name: "Delete this version", exact: true })).toBeFocused();
  await drive.tab(1);
  await expect(page.getByRole("switch", { name: "Batch", exact: true })).toBeFocused();
  await drive.tab(1);
  await expect(page.getByRole("button", { name: "Previous provisional note", exact: true })).toBeFocused();
  await drive.tab(1);
  await expect(page.getByRole("button", { name: "Next provisional note", exact: true })).toBeFocused();
  await drive.tab(1);
  await expect(page.getByRole("textbox", { name: "Find in transcript…", exact: true })).toBeFocused();
};
