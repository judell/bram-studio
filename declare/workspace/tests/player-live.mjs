// The player's load tracking, against the live Studio server (studio-port.json): a paragraph
// is selected and its clip loads, then another, then a caret seek on the second. The fixture
// serves no audio, so this runs only live. It guards the watch in app.declare (mediaWatch):
// before it took `duration` as the load signal, the first clip armed loadedTarget and no later
// one did, so every later seek and deferred play waited for a load that never showed.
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
};
