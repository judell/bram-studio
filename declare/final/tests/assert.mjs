// The Final transcript page, driven as a person drives it, against the
// recorded fixtures beside this file (tests/fixtures: Volts, one version,
// 160 turns, 69 notes). Nothing reaches Studio's server: the program's api
// is "." under the check harness, and --fixtures answers from files.
//
//   cd ~/declarelang && npx declare-verify /Users/jonudell/bram-studio/declare/final/app.declare \
//       --assert /Users/jonudell/bram-studio/declare/final/tests/assert.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/final/tests/fixtures
//
// Each section is one control of the XMLUI page (components/FinalTranscript.xmlui),
// in the order the page lays them out.

// The harness mounts the program at /__app__/, so a route is matched by its tail.
const at = (route) => new RegExp(route.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + "(\\?|$)");

// Why this exists: the overlapping-chips bug of 2026-12-14. A recycled row's
// word chips were all drawn at the row's origin, so they piled on one another.
// This reads the landed row's chips' frames and asserts they are distinct. It
// fails until the runtime fix is rebuilt in (item declare-final-landed-chips-assert).
async function landedRowFrames(drive, target) {
  let n = -1;
  for (let i = 0; i < 60; i++) {
    let t;
    try { t = await drive.read("app.page.turnsList." + i + ".turnI"); } catch (e) { break; }
    if (t === target) { n = i; break; }
  }
  if (n < 0) throw new Error("no built row has turnI " + target + " (scanned the Table's rows)");
  const row = "app.page.turnsList." + n;
  const rowHeight = await drive.read(row + ".height");
  const chips = [];
  for (let j = 0; j < 400; j++) {
    try {
      const p = row + ".col.flow." + j;
      chips.push({
        j,
        x: await drive.read(p + ".x"), y: await drive.read(p + ".y"),
        w: await drive.read(p + ".width"), h: await drive.read(p + ".height"),
      });
    } catch (e) { break; }
  }
  return { n, rowHeight, chips, target };
}

function expectDistinctFrames(frames) {
  const { n, rowHeight, chips, target } = frames;
  if (chips.length < 2) throw new Error("row " + n + " (turn " + target + ") has " + chips.length + " chips; expected at least 2");
  for (const c of chips) {
    if (!(c.w > 0)) throw new Error("chip " + c.j + " in row " + n + " (turn " + target + ") has width " + c.w);
  }
  const seen = new Map();
  for (const c of chips) {
    const key = c.x + "," + c.y;
    if (seen.has(key)) {
      throw new Error("chips " + c.j + " and " + seen.get(key) + " share the frame " + key + " in row " + n + " (turn " + target + ")");
    }
    seen.set(key, c.j);
  }
  const bottom = Math.max(...chips.map((c) => c.y + c.h));
  if (!(rowHeight >= bottom)) {
    throw new Error("row " + n + " (turn " + target + ") is " + rowHeight + " high but its chips reach " + bottom);
  }
}

async function allRowFrames(drive) {
  const rows = [];
  for (let i = 0; i < 60; i++) {
    let t;
    try { t = await drive.read("app.page.turnsList." + i + ".turnI"); } catch (e) { break; }
    const row = "app.page.turnsList." + i;
    const rowHeight = await drive.read(row + ".height");
    const chips = [];
    for (let j = 0; j < 400; j++) {
      try {
        const p = row + ".col.flow." + j;
        chips.push({ j, x: await drive.read(p + ".x"), y: await drive.read(p + ".y"),
                     w: await drive.read(p + ".width"), h: await drive.read(p + ".height") });
      } catch (e) { break; }
    }
    rows.push({ n: i, rowHeight, chips, target: t });
  }
  return rows;
}

function expectDistinctFramesInEveryRow(rows) {
  for (const r of rows) expectDistinctFrames(r);
}

export default async ({ drive, expect, page }) => {
  await drive.settleData();

  // ── the top: Make, the line, the version, Download, Delete
  const make = page.getByRole("button", { name: "Remake final transcript", exact: true });
  await expect(make).toBeVisible();
  await expect(make).toBeDisabled();                       // upToDate in the fixture
  await expect.text("app.page.row1.lineText", "1 version");
  await expect.attr("app.page.row1.makeBtn", "tooltipLabel",
    "Up to date: made from the newest final video with the samples you have now. Add samples or remake the video first.");
  await expect.hidden("app.page.row1.compareSwitch");       // one version: no Compare
  await expect.text("app.page.row2.versionPick", "v1 · 2026-12-13 22:33:52 · 111 turns, 0 (?) (newest)");
  await expect(page.getByText("Download:")).toBeVisible();
  await expect(page.getByRole("button", { name: "Markdown", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "HTML", exact: true })).toBeVisible();
  await expect.text("app.page.samples", "Samples: Daan 93 s · David 99 s · timed by video v1");
  await expect.text("app.page.noteText", "The edit has changed since the newest final video");

  // Delete asks, Keep returns
  await drive.click("app.page.row2.deleteBtn");
  await expect(page.getByText("Delete v1?")).toBeVisible();
  await drive.click("app.page.row2.keepBtn");
  await expect(page.getByText("Delete v1?")).toBeHidden();
  await drive.click("app.page.row2.deleteBtn");
  await drive.click("app.page.row2.confirmBtn");
  await expect.request("POST", at("/podcast/final-transcript/delete"), { body: { source: "electrotech-infotech.mp3", n: 1 } });

  // Stop while matching (the stream's progress, set as the message would)
  await drive.set("app", "busy", { done: 5, total: 10 });
  await expect.text("app.page.row1.lineText", "Matching voices: 50%");
  await drive.click("app.page.row1.stopBtn");
  await expect.request("POST", at("/speakers/propagate/stop"), { body: { source: "electrotech-infotech.mp3" } });
  await drive.set("app", "busy", null);
  await expect.text("app.page.row1.lineText", "1 version");

  // ── the rows: three columns, the first turn's words (by view path: a
  //    word's name recurs in other turns, so a locator by name is ambiguous)
  const W = (k) => "app.page.turnsList.0.col.flow." + k;      // row 0's k-th item: Hello, greetings. Hi, everyone.
  await expect.visible(W(0));
  await expect.text(W(0), "Hello,");
  await expect(page.getByText("David Roberts").first()).toBeVisible();
  await expect(page.getByText("0:06").first()).toBeVisible();
  expect((await drive.read("app.turns")).length).toBe(160);            // every turn in the data…
  expect(await drive.read("app.list.childViews.length")).toBeLessThan(160);   // …and only the window's rows built (virtualized; see the Table's comment)

  // ── the provisional stepper: "Provisional: 64", › lands the first at the top
  await expect.text("app.page.row2.prov.provLabel", "Provisional: 64");
  await drive.click("app.page.row2.prov.next");
  await drive.settleMotion();
  expectDistinctFrames(await landedRowFrames(drive, (await drive.read("app.provRows"))[0].row));
  expectDistinctFramesInEveryRow(await allRowFrames(drive));
  await expect.text("app.page.row2.prov.provLabel", "Provisional 1 of 64");
  const provRows = await drive.read("app.provRows");
  expect(await drive.read("app.provCurId")).toBe(provRows[0].note.id);
  expect(provRows.length).toBe(64);
  await expect.request("POST", at("/podcast/log"), { body: { ev: "provisional-step", n: 1, of: 64 } });
  await drive.click("app.page.row2.prov.prev");
  await drive.settleMotion();
  { const pr = await drive.read("app.provRows"); expectDistinctFrames(await landedRowFrames(drive, pr[pr.length - 1].row)); }
  expectDistinctFramesInEveryRow(await allRowFrames(drive));
  await expect.text("app.page.row2.prov.provLabel", "Provisional 64 of 64");
  const last = provRows[63].row;
  expect(await drive.read("app.list.firstVisibleRow")).toBeLessThanOrEqual(last);
  expect(await drive.read("app.list.lastVisibleRow")).toBeGreaterThanOrEqual(last);
  expect(await drive.read("app.landing")).toBe(null);       // the row arrived and said so

  // ── find: counts as the XMLUI counts, steps, lands
  await drive.click("app.page.row2.findBar.field");
  await drive.type("energy");
  await drive.wait(250);                                    // the 200 ms pause
  expect(await drive.read("app.needle")).toBe("energy");
  const total = (await drive.read("app.plan")).total;
  expect(total).toBeGreaterThan(5);
  await expect.text("app.page.row2.findBar.count", "1 / " + total);
  await drive.click("app.page.row2.findBar.nextBtn");
  await expect.text("app.page.row2.findBar.count", "2 / " + total);
  await drive.click("app.page.row2.findBar.lastBtn");
  await expect.text("app.page.row2.findBar.count", total + " / " + total);
  await drive.click("app.page.row2.findBar.firstBtn");
  await expect.text("app.page.row2.findBar.count", "1 / " + total);
  await expect.request("POST", at("/podcast/log"), { body: { ev: "find", view: "final", q: "energy" } });
  await drive.click("app.page.row2.findBar.clearBtn");
  await drive.wait(250);
  expect(await drive.read("app.needle")).toBe("");
  await expect.hidden("app.page.row2.findBar.count");

  // ── selecting words: a click selects one, Shift-click extends, Annotate appears
  await drive.set("app", "landing", null);
  await drive.call("app", "land", 0, "test");
  await drive.settleMotion();
  await drive.click(W(0));
  expect(await drive.read("app.sel")).toEqual({ turn: 0, a: 1, b: 1 });
  await drive.click(W(1), { modifiers: ["Shift"] });
  expect(await drive.read("app.sel")).toEqual({ turn: 0, a: 1, b: 2 });
  await expect(page.getByRole("button", { name: "Annotate", exact: true })).toBeVisible();
  await expect.request("POST", at("/podcast/log"), { body: { ev: "annotate-select", turn: 0, from: 1, to: 2, text: "Hello, greetings." } });
  expect(await drive.read(W(0) + ".accessibilityPressed")).toBe(true);
  expect(await drive.read(W(3) + ".accessibilityPressed")).toBe(false);
  // Annotate: no doorway under the harness, so the request falls back to the clipboard
  await page.getByRole("button", { name: "Annotate", exact: true }).click();
  await drive.waitReal(300);
  await expect(page.getByText(/Bram didn't come forward/)).toBeVisible();
  await expect.request("POST", at("/podcast/log"), { body: { ev: "ask-agent", prompt: "annotate", outcome: "rejected:no-doorway" } });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await drive.read("app.sel")).toBe(null);
  await expect(page.getByRole("button", { name: "Annotate", exact: true })).toBeHidden();

  // a drag across words selects the stretch: the pointer goes down on "Hi,"
  // and is let go over "everyone." (the next chip on the same line)
  const dragWords = async () => {
    const dx = (await drive.read(W(3) + ".x")) - (await drive.read(W(2) + ".x"));
    await drive.press(W(2));
    await drive.moveBy(Math.round(dx / 2), 0);
    await drive.moveBy(Math.round(dx / 2), 0);
    await drive.release();
    await drive.wait(50);
  };
  await dragWords();
  expect(await drive.read("app.sel")).toEqual({ turn: 0, a: 3, b: 4 });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // ── the note dialog: ⓘ after a note's last word; Esc closes; Accept, Edit, Delete
  const info = page.getByRole("button", { name: "Open the note", exact: true }).first();
  await info.click();
  await drive.settleMotion();
  await expect(page.getByRole("dialog")).toBeVisible();
  const openId = await drive.read("app.noteId");
  const notes = await drive.read("app.allNotes");
  const note1 = notes.find((x) => x.id === openId);
  expect(note1).toBeTruthy();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText(note1.words.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))).toBeVisible();
  await drive.key("Escape");
  await drive.settleMotion();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await drive.read("app.noteId")).toBe(-1);
  // a provisional one: Accept posts the body NoteDialog.xmlui sends
  const prov = notes.find((x) => x.provisional && x.placed);
  await drive.call("app", "openNote", prov.id);
  await drive.settleMotion();
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText("Provisional", { exact: true })).toBeVisible();
  await dlg.getByRole("button", { name: "Accept", exact: true }).click();
  await expect.request("POST", at("/notes/update"), { body: { id: prov.id, provisional: false } });
  await expect.request("POST", at("/podcast/log"), { body: { ev: "note", op: "accept", id: prov.id } });
  await dlg.getByRole("button", { name: "Edit", exact: true }).click();
  await drive.settleMotion();
  await expect(dlg.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await drive.selectAll("app.noteDialog.body.editor");
  await drive.type("A new note.");
  await expect(dlg.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
  await dlg.getByRole("button", { name: "Save", exact: true }).click();
  await expect.request("POST", at("/notes/update"), { body: { id: prov.id, markdown: "A new note." } });
  await expect.request("POST", at("/podcast/log"), { body: { ev: "note", op: "update", id: prov.id, chars: 11 } });
  await drive.settleMotion();
  await dlg.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dlg.getByText("Delete this note?")).toBeVisible();
  await dlg.getByRole("button", { name: "Keep", exact: true }).click();
  await expect(dlg.getByText("Delete this note?")).toBeHidden();
  await dlg.getByRole("button", { name: "Delete", exact: true }).click();
  await dlg.getByRole("button", { name: "Delete", exact: true }).click();
  await expect.request("POST", at("/notes/delete"), { body: { id: prov.id } });
  await drive.settleMotion();
  await expect(page.getByRole("dialog")).toBeHidden();

  // ── Batch: chips, Annotate N, Sent, Clear; saved for the next visit
  await drive.click("app.page.row2.batchRow.batchSwitch");
  expect(await drive.read("app.batchMode")).toBe(true);
  await expect(page.getByText("Batch: select passages in any turn, then Annotate them together.")).toBeVisible();
  await drive.call("app", "land", 0, "test");
  await drive.settleMotion();
  await drive.click(W(0));
  expect((await drive.read("app.batch")).length).toBe(1);
  await dragWords();
  expect((await drive.read("app.batch")).map((b) => b.from + "-" + b.to)).toEqual(["1-1", "3-4"]);
  await expect(page.getByRole("button", { name: "Annotate 2", exact: true })).toBeVisible();
  expect(await page.evaluate((s) => window.localStorage.getItem("studio.batch:" + s), "electrotech-infotech.mp3")).toContain('"from":1');
  await page.getByRole("button", { name: "Annotate 2", exact: true }).click();
  await drive.waitReal(300);
  await expect(page.getByRole("button", { name: "Sent 2", exact: true })).toBeDisabled();
  await expect(page.getByText("the chips clear as the notes arrive")).toBeVisible();
  await expect.request("POST", at("/podcast/log"), { body: { ev: "ask-agent", prompt: "annotate-batch" } });
  await page.getByRole("button", { name: "Remove from the batch", exact: true }).first().click();
  expect((await drive.read("app.batch")).length).toBe(1);
  await expect(page.getByRole("button", { name: "Annotate 1", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  expect((await drive.read("app.batch")).length).toBe(0);
  expect(await page.evaluate((s) => window.localStorage.getItem("studio.batch:" + s), "electrotech-infotech.mp3")).toBe(null);
  await drive.click("app.page.row2.batchRow.batchSwitch");
  expect(await drive.read("app.batchMode")).toBe(false);

  // ── Compare, with a second version made up on the spot: the request goes out
  await drive.call("app.ft", "set", ["versions", "-"], { n: 0, madeAt: "2026-12-12 10:00:00", video: 1, turns: 100, unsure: 2,
    samples: [{ name: "Daan Walter", secs: 60 }], md: "x", html: "y" });
  await expect.visible("app.page.row1.compareSwitch");
  await drive.click("app.page.row1.compareSwitch");
  expect(await drive.read("app.comparing")).toBe(true);
  await expect.hidden("app.page.row2");
  await expect.visible("app.page.cmpHead");
  await expect.request("GET", at("/podcast/final-transcript/compare"));
  expect(await drive.read("app.aVer")).toBe(0);
  expect(await drive.read("app.bVer")).toBe(1);
  await drive.click("app.page.row1.compareSwitch");
  await expect.visible("app.page.row2");

  // ── the pencil: the Workspace on the turn's paragraph, with the way back
  await drive.call("app", "land", 0, "test");
  await drive.settleMotion();
  const pencil = await drive.read("app.page.turnsList.0.when.pencil.link");
  expect(pencil).toContain("/declare/workspace/?para=0&back=" + encodeURIComponent("/declare/final/?n=1&turn=0"));
};
