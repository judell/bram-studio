// The player's load tracking, against the live Studio server (studio-port.json): a paragraph
// is selected and its clip loads, then another, then a caret seek on the second, then a
// same-duration reload with a deferred play (judell/declarelang#1: Media.load() must clear
// `loaded` on the HTML element path so `mediaWatch` re-arms `loadedTarget` even when the new
// clip has the exact same duration as the old one). The fixture serves no audio, so this runs
// only live.
//
//   cd ~/declarelang && npx declare-verify /Users/jonudell/bram-studio/declare/workspace/app.declare \
//       --assert /Users/jonudell/bram-studio/declare/workspace/tests/player-live.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/workspace/tests/fixtures
import fs from "node:fs";
const port = JSON.parse(fs.readFileSync(new URL("../../../studio-port.json", import.meta.url), "utf8")).port;

export default async ({ drive, expect }) => {
  await drive.settleData();
  await drive.set("app", "api", "http://127.0.0.1:" + port);
  await drive.set("app.shell", "api", "http://127.0.0.1:" + port);
  await drive.call("app.shell.projects", "fetch");
  await drive.call("app.shell.settings", "fetch");
  await drive.settleData();
  for (let i = 0; i < 60; i++) {
    if ((await drive.read("app.allParas.length")) > 1) break;
    await drive.wait(500);
  }
  await drive.settleData();
  const paras = await drive.read("app.allParas");
  const kept = paras.filter((p) => p.kept > 0).map((p) => p.para);
  expect(kept.length).toBeGreaterThan(1);
  const [a, b] = [kept[0], kept[1]];

  const armed = async () => {
    for (let i = 0; i < 40; i++) {
      if ((await drive.read("app.loadedTarget")) === (await drive.read("app.videoTarget"))) return true;
      await drive.wait(250);
    }
    return false;
  };

  await drive.call("app", "selectPara", a, "test");
  await drive.settleData();
  expect(await armed()).toBe(true);
  expect(await drive.read("app.videoTarget")).toMatch(/^clip:/);

  await drive.call("app", "selectPara", b, "test");
  await drive.settleData();
  expect(await armed()).toBe(true);
  expect(await drive.read("app.videoTarget")).toContain(":" + b + ":");

  // a caret seek on the second paragraph applies at once, since its clip is in
  await drive.call("app", "queueSeek", b, 2.5);
  await drive.settleMotion();
  expect(await drive.read("app.videoSeek")).toBe(null);
  expect(Math.abs((await drive.read("app.player.position")) - 2.5)).toBeLessThan(0.3);

  // Same-duration reload with deferred Play (Preparing…): changing para b's av key and text
  // reloads the exact same clip (identical duration). With judell/declarelang#1 fixed,
  // Media.load() clears `loaded`, so `loaded` flips false -> true, re-arms `loadedTarget`,
  // clears `videoCmd` (Preparing…), and seeks/starts playback.
  const bItem = paras.find((p) => p.para === b);
  const oldText = bItem.text;
  const durBefore = await drive.read("app.player.duration");
  await drive.set("app", "videoCmd", { para: b, play: true, caret: 0, oldText });
  expect(await drive.call("app", "isPreparingPara", b)).toBe(true);
  const updated = paras.map((p) => (p.para === b ? { ...p, av: "same-dur-repro", text: oldText + " " } : p));
  await drive.set("app.paras", "value", updated);
  await drive.settleData();
  expect(await armed()).toBe(true);
  expect(await drive.read("app.videoTarget")).toBe("clip:" + b + ":same-dur-repro");
  expect(await drive.read("app.player.duration")).toBe(durBefore);
  for (let i = 0; i < 20; i++) {
    if ((await drive.read("app.videoCmd")) === null) break;
    await drive.wait(100);
  }
  expect(await drive.read("app.videoCmd")).toBe(null);
  expect(await drive.call("app", "isPreparingPara", b)).toBe(false);
  await drive.set("app.player", "playing", false);
};
