// The Workspace core page, driven as a person drives it, against recorded
// fixtures beside this file (tests/fixtures: Volts, 45 paragraphs, cuts,
// second opinions, marks, readings).
//
//   cd ~/declarelang && npx declare-verify /Users/jonudell/bram-studio/declare/workspace/app.declare \
//       --assert /Users/jonudell/bram-studio/declare/workspace/tests/assert.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/workspace/tests/fixtures

const at = (route) => new RegExp(route.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + "(\\?|$)");

export default async ({ drive, expect, page }) => {
  await drive.settleData();

  // ── 1. Shell & boot state
  await expect.text("app.shell.header.title", "Bram Studio");
  await expect.attr("app.shell.header.picker", "label", "Volts: Electrotech and infotech · podcast");
  expect(await drive.read("app.shell.useDeclareWorkspace")).toBe(true);
  await expect.text("app.body.leftPane.transcriptMeta", "Transcribed 2026-12-13 10:00:00 with ggml-large-v3-turbo.bin");
  await expect.text("app.body.leftPane.editControls.editStats", "620 words kept, 2:52 long; 14 cut (0:07)");
  await expect.text("app.body.leftPane.editControls.undoHint",
    "Undo would your edit (1 word cut) in “Hello everyone…” · Redo would elide 2 tics in “Hello everyone…”");

  // Second opinion row
  await expect(page.getByRole("button", { name: "Hear with Whisper medium", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hear with all", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hear with Whisper medium", exact: true }).click();
  await expect.request("POST", at("/transcripts/opinion"), { body: { source: "electrotech-infotech.mp3", engine: "whisper-medium" } });
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await drive.set("app", "opinionProgress", null);

  // Cuts collapsible Disclosure
  expect(await drive.read("app.cutsSummary")).toBe("Cuts: 2, 0:07");
  expect(await drive.read("app.cutsOpen")).toBe(false);
  await drive.click("app.body.leftPane.cutsDisclosure._line");
  await drive.settleMotion();
  expect(await drive.read("app.cutsOpen")).toBe(true);
  expect(await drive.read("app.body.leftPane.cutsDisclosure._body.cutsItems.childViews.length")).toBe(2);
  await expect(page.getByRole("button", { name: "More", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByRole("button", { name: "Less", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Less", exact: true }).click();
  await drive.click("app.body.leftPane.cutsDisclosure._line");
  await drive.settleMotion();

  // ── 2. Virtualized paragraph table
  expect((await drive.read("app.allParas")).length).toBe(45);
  expect(await drive.read("app.list.childViews.length")).toBeLessThan(45);

  // ── 3. First click selects card; second click enters editing; blur saves
  await drive.click("app.body.rightPane.paraList.0.card.topRow.readWrap");
  expect(await drive.read("app.currentPara")).toBe(0);
  expect(await drive.read("app.editing")).toBe(false);
  await expect(page.getByText("Click the text to edit")).toBeVisible();
  await expect.request("POST", at("/podcast/log"), { body: { ev: "current", para: 0, by: "click" } });

  // Second click enters editing mode
  await drive.click("app.body.rightPane.paraList.0.card.topRow.readWrap");
  await drive.settleMotion();
  expect(await drive.read("app.editing")).toBe(true);
  await expect(page.getByText("Editing · saves when you click outside")).toBeVisible();
  await expect.visible("app.body.rightPane.paraList.0.card.topRow.editor");

  // Caret seek & selection for Replace everywhere
  await drive.settleData();
  await drive.call("app", "editorSelectionChanged", 0, "Hello everyone welcome to the solar power show today.", 9,
    "Hello everyone welcome to the solar power show today.", 15, 15);
  await expect.request("POST", at("/podcast/log"), { body: { ev: "caret", para: 0, at: 15, t: 1.1 } });

  // Selection reveals Replace everywhere… -> dry run -> submit
  await drive.call("app", "editorSelectionChanged", 0, "Hello everyone welcome to the solar power show today.", 9,
    "Hello everyone welcome to the solar power show today.", 30, 35);
  expect(await drive.read("app.selReplaceWord")).toBe("solar");
  await expect(page.getByRole("button", { name: "Replace everywhere…", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Replace everywhere…", exact: true }).click();
  await drive.settleData();
  await expect.request("POST", at("/transcripts/replace"), {
    body: { source: "electrotech-infotech.mp3", before: "solar", after: "", dryRun: true }
  });
  await expect(page.getByText("Replace “solar” (3 places in 2 paragraphs) with:")).toBeVisible();
  await drive.set("app", "repAfter", "wind");
  await page.getByRole("button", { name: "Replace", exact: true }).click();
  await drive.settleData();
  await expect.request("POST", at("/transcripts/replace"), {
    body: { source: "electrotech-infotech.mp3", before: "solar", after: "wind" }
  });
  expect(await drive.read("app.rep")).toBe(null);

  // Edit & blur saves via /transcripts/edit
  await drive.call("app", "beginEdit", 0, "Hello everyone welcome to the solar power show today.");
  await drive.set("app", "editDraft", "Hello everyone welcome to the show today.");
  await drive.call("app", "blurEdit", 0, "Hello everyone welcome to the solar power show today.");
  await drive.settleData();
  await expect.request("POST", at("/transcripts/edit"), {
    body: { source: "electrotech-infotech.mp3", para: 0, text: "Hello everyone welcome to the show today." }
  });
  await drive.set("app", "savingPara", -1);
  await drive.set("app", "savingOldText", "");

  // Deferred Play (Preparing…) when unsaved edit exists, second click cancels
  await drive.call("app", "beginEdit", 0, "Hello everyone welcome to the solar power show today.");
  await drive.set("app", "editDraft", "Hello everyone edited draft.");
  await drive.set("app", "lastCaret", 6);
  await drive.call("app", "cardPlayClick", 0, "Hello everyone welcome to the solar power show today.");
  expect(await drive.call("app", "isPreparingPara", 0)).toBe(true);
  await expect(page.getByRole("button", { name: "Preparing…", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Preparing…", exact: true }).click();
  expect(await drive.read("app.videoCmd")).toBe(null);
  await drive.set("app", "editing", false);
  await drive.set("app", "savingPara", -1);
  await drive.set("app", "savingOldText", "");
  await drive.set("app", "editDraft", "Hello everyone welcome to the solar power show today.");

  // ── 4. Tics, cuts, and Other readings on card 0
  await page.getByRole("button", { name: "Elide 2 tics", exact: true }).click();
  await expect.request("POST", at("/transcripts/elide"), { body: { source: "electrotech-infotech.mp3", para: 0 } });
  await page.getByRole("button", { name: "Restore tics", exact: true }).click();
  await expect.request("POST", at("/transcripts/restore"), { body: { source: "electrotech-infotech.mp3", para: 0, reason: "tic" } });
  await page.getByRole("button", { name: "Leave the audio", exact: true }).first().click();
  await expect.request("POST", at("/transcripts/unsaid"), { body: { source: "electrotech-infotech.mp3", ids: [101, 102], unsaid: true } });

  // Other readings: Play (/transcripts/cliptimes), ⓘ No-Play dialog, Use this, Leave it
  await expect(page.getByText("2 of 2 heard").first()).toBeVisible();
  await drive.click("app.body.rightPane.paraList.0.card.readingsBox.0.playBtn");
  await drive.settleData();
  await expect.request("GET", at("/transcripts/cliptimes"));
  await expect.request("POST", at("/podcast/log"), { body: { ev: "reading", act: "play", para: 0, key: "r-playable-1" } });

  await drive.click("app.body.rightPane.paraList.0.card.readingsBox.1.noPlayBtn");
  await drive.settleMotion();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText(/show tonight.*1:05/)).toBeVisible();
  await drive.key("Escape");
  await drive.settleMotion();
  await expect(page.getByRole("dialog")).toBeHidden();

  await drive.click("app.body.rightPane.paraList.0.card.readingsBox.0.useBtn");
  await expect.request("POST", at("/transcripts/correct"), {
    body: { source: "electrotech-infotech.mp3", ids: [3], words: ["lunar"] }
  });
  await drive.click("app.body.rightPane.paraList.0.card.readingsBox.0.leaveBtn");
  await expect.request("POST", at("/transcripts/reading/leave"), {
    body: { source: "electrotech-infotech.mp3", key: "r-playable-1" }
  });

  // Clear paragraph (× button)
  await drive.click("app.body.rightPane.paraList.0.card.topRow.clearBtn");
  await expect.request("POST", at("/transcripts/edit"), { body: { source: "electrotech-infotech.mp3", para: 0, text: "" } });
  await expect.request("POST", at("/podcast/log"), { body: { ev: "clear", para: 0, words: 9 } });

  // Deselect by outside click
  await drive.call("app", "deselectByOutside");
  expect(await drive.read("app.currentPara")).toBe(-1);

  // ── 5. Find in paragraphs: debounce, counts, step, long jump to para 40
  await drive.click("app.body.rightPane.findBar.field");
  await drive.type("solar");
  await drive.wait(250);
  expect(await drive.read("app.needle")).toBe("solar");
  await expect.text("app.body.rightPane.findBar.count", "1 / 3");
  expect(await drive.read("app.currentPara")).toBe(0);

  await drive.click("app.body.rightPane.findBar.lastBtn");
  await drive.settleMotion();
  await expect.text("app.body.rightPane.findBar.count", "3 / 3");
  expect(await drive.read("app.currentPara")).toBe(40);
  expect(await drive.read("app.landing")).toBe(null);
  expect(await drive.read("app.list.firstVisibleRow")).toBeLessThanOrEqual(40);
  expect(await drive.read("app.list.lastVisibleRow")).toBeGreaterThanOrEqual(40);
  await expect.request("POST", at("/podcast/log"), { body: { ev: "find", view: "workspace", q: "solar", key: 40 } });

  await drive.click("app.body.rightPane.findBar.clearBtn");
  await drive.wait(250);
  expect(await drive.read("app.needle")).toBe("");
  await expect.hidden("app.body.rightPane.findBar.count");

  // ── 6. Undo / Redo + ?para=&back= handoff
  await drive.click("app.body.leftPane.editControls.undoRow.undoBtn");
  await drive.settleData();
  await expect.request("POST", at("/transcripts/undo"), { body: { source: "electrotech-infotech.mp3" } });
  await drive.click("app.body.leftPane.editControls.undoRow.redoBtn");
  await drive.settleData();
  await expect.request("POST", at("/transcripts/redo"), { body: { source: "electrotech-infotech.mp3" } });

  // Simulate ?para=10&back=/declare/final/?n=1&turn=3 arrival
  await drive.set("app", "backHref", "/declare/final/?n=1&turn=3");
  await expect.visible("app.topStrip.backLink");
  expect(await drive.read("app.topStrip.backLink.link")).toBe("/declare/final/?n=1&turn=3");
  await drive.set("app", "jumped", false);
  await drive.set("app", "initPara", 10);
  await drive.call("app", "handleParasLoaded");
  await drive.settleMotion();
  expect(await drive.read("app.currentPara")).toBe(10);
  expect(await drive.read("app.jumped")).toBe(true);
  expect(await drive.read("app.landing")).toBe(null);

  // ── 7. Samples mode: the switch, the words, a stretch for a speaker, the list
  const sw = "app.body.leftPane.samplesSection.switchRow.samplesSwitch";
  await drive.click("app.body.rightPane.paraList.0.card.topRow.readWrap");
  expect(await drive.read("app.currentPara")).toBe(0);
  expect(await drive.read(sw + ".disabled")).toBe(false);
  await drive.click(sw);
  await drive.settleData();
  await drive.settleMotion();
  expect(await drive.read("app.tagMode")).toBe(true);
  await expect.request("GET", /\/transcripts\/paras\?.*words=1/);
  await expect.request("GET", at("/speakers/samples"));
  expect(await drive.read("app.currentPara")).toBe(0);
  expect(await drive.read("app.landing")).toBe(null);
  await expect.hidden("app.body.rightPane.paraList.0.card.topRow.readWrap");
  await expect.visible("app.body.rightPane.paraList.0.card.topRow.wordsWrap");
  await expect.text("app.body.leftPane.samplesSection.samplesBody.taggedText", "Samples: David 1 s · Jesse 8 s");
  expect(await drive.read("app.sampleSummary")).toBe("2 samples · ⚠ 1 with someone else in them");
  expect(await drive.read("app.body.leftPane.samplesSection.samplesBody.samplesDisclosure._body.samplesItems.childViews.length")).toBe(2);
  await expect(page.getByText("Sounds like David Roberts", { exact: false })).toBeVisible();

  // A tagged word is underlined and names its speaker; a stretch is a click and a Shift-click
  const chips = "app.body.rightPane.paraList.0.card.topRow.wordsWrap.";
  expect(await drive.read(chips + "5.tagged")).toBe(true);
  expect(await drive.read(chips + "5.tooltipLabel")).toBe("Sample: David Roberts");
  expect(await drive.read(chips + "1.tagged")).toBe(false);
  await drive.click(chips + "1");
  expect(await drive.read("app.sampleSel")).toEqual({ para: 0, anchor: 2, focus: 2 });
  await drive.click(chips + "3", { modifiers: ["Shift"] });
  expect(await drive.read("app.sampleSel")).toEqual({ para: 0, anchor: 2, focus: 4 });
  expect(await drive.read(chips + "2.inSel")).toBe(true);
  expect(await drive.read(chips + "4.inSel")).toBe(false);
  await expect.visible("app.body.rightPane.paraList.0.card.sampleForRow");
  await expect.request("POST", at("/podcast/log"), { body: { ev: "select", para: 0, from: 2, to: 4 } });

  // Play selection: just the stretch, by the marks (from "everyone" to the word after "to").
  // (Section 3's save is still "in flight" on the fixture, since its paragraph never changes.)
  await drive.set("app", "savingPara", -1);
  await drive.set("app", "savingOldText", "");
  await expect(page.getByRole("button", { name: "Play selection", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play selection", exact: true }).click();
  await drive.settleData();
  expect(await drive.read("app.videoCmd")).toEqual({ para: 0, play: true, from: 0.5, to: 2.2 });
  await drive.set("app", "videoCmd", null);

  // A drag from one word across the next extends the stretch while it is over them
  await drive.press(chips + "1");
  await drive.moveBy(40, 0);
  await drive.moveBy(40, 0);
  await drive.release();
  expect(await drive.read("app.sampleDrag")).toBe(false);
  const dragged = await drive.read("app.sampleSel");
  expect(dragged.anchor).toBe(2);
  expect(dragged.focus).toBeGreaterThan(2);

  // Whose voice: the speaker's button tags the stretch, and the row goes
  await drive.click(chips + "1");
  await drive.click(chips + "3", { modifiers: ["Shift"] });
  await page.getByRole("button", { name: "Jesse Jenkins", exact: true }).click();
  await drive.settleData();
  await expect.request("POST", at("/words/speaker"), { body: { source: "electrotech-infotech.mp3", from_id: 2, to_id: 4, speaker_id: 2 } });
  expect(await drive.read("app.sampleSel")).toBe(null);
  await expect.hidden("app.body.rightPane.paraList.0.card.sampleForRow");

  // Clear a sample from the list; a flagged part has its own Clear
  await page.getByRole("button", { name: "Clear", exact: true }).first().click();
  await drive.settleData();
  await expect.request("POST", at("/words/speaker"), { body: { from_id: 6, to_id: 7, speaker_id: null } });

  // Back to editing from the card; the selected card is held
  await drive.click("app.body.rightPane.paraList.0.card.actionRow.editTextBtn");
  await drive.settleData();
  await drive.settleMotion();
  expect(await drive.read("app.tagMode")).toBe(false);
  expect(await drive.read("app.currentPara")).toBe(0);
  await expect.visible("app.body.rightPane.paraList.0.card.topRow.readWrap");
  await expect.request("POST", at("/podcast/log"), { body: { ev: "samples-off", by: "card", para: 0 } });

  // ── 8. The Raw transcript (?view=raw): segments, Find, play from a time, the arrival
  await drive.call("app", "deselectByOutside");
  await drive.set("app", "jumped", false);
  await drive.set("app", "initPara", 0);
  await drive.set("app", "view", "raw");
  await drive.settleData();
  await drive.settleMotion();
  expect(await drive.read("app.raw")).toBe(true);
  expect(await drive.read("app.shell.page")).toBe("raw");
  await expect.hidden("app.body.rightPane.paraList");
  await expect.visible("app.body.rightPane.segList");
  await expect.hidden("app.body.leftPane.editControls");
  await expect.visible("app.body.leftPane.rawHint");
  expect((await drive.read("app.allSegments")).length).toBe(8);
  expect(await drive.read("app.rawPlace")).toBe(1);
  expect(await drive.read("app.landing")).toBe(null);
  await expect.request("POST", at("/podcast/log"), { body: { ev: "raw-place", para: 0, segment: 1 } });
  await expect.text("app.body.rightPane.segList.3.line", "Jesse Jenkins");
  expect(await drive.read("app.body.rightPane.segList.3.line.width")).toBeGreaterThan(400);
  expect(await drive.read("app.body.rightPane.segList.3.line.2.width")).toBeGreaterThan(200);

  // Find over the segments
  await drive.click("app.body.rightPane.findBar.field");
  await drive.type("solar");
  await drive.wait(250);
  await expect.text("app.body.rightPane.findBar.count", "1 / 3");
  await drive.click("app.body.rightPane.findBar.lastBtn");
  await drive.settleMotion();
  await expect.text("app.body.rightPane.findBar.count", "3 / 3");
  expect((await drive.read("app.plan")).activeKey).toBe(5);
  expect(await drive.read("app.landing")).toBe(null);
  await expect.request("POST", at("/podcast/log"), { body: { ev: "find", view: "raw", q: "solar", key: 5 } });
  await drive.click("app.body.rightPane.findBar.clearBtn");
  await drive.wait(250);

  // A time plays the original recording from there; the segment playing is the place
  await drive.click("app.body.rightPane.segList.2.line.timeBtn");
  await drive.settleData();
  await expect.request("POST", at("/podcast/log"), { body: { ev: "raw-play", t: 9.8 } });
  expect(await drive.read("app.rawPlace")).toBe(1);
};
