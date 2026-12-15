import { describe, expect, it } from "vitest";
import { LaunchOptions } from "../src/domain/options";
import { checkPrefix, exclusivePeers, groupOf } from "../src/domain/rc1Catalog";
const env = (name: string, value: string) => ({kind: "environment" as const, name, value});
const dll = (value: string) => env("WINEDLLOVERRIDES", value);
describe("RC1 list integration", () => {
  it("merges DLL and keeps unrelated options", () => {
    const source = 'PROTON_REMOTE_DEBUG_CMD=trainer.exe WINEDLLOVERRIDES="dinput8=n,b" %command% --launcher-skip';
    const result = LaunchOptions.parse(source).setEnabled(dll("version=n,b"), true);
    expect(result.ok).toBe(true);
    expect(result.value.getEnvironment("WINEDLLOVERRIDES")).toBe("dinput8=n,b;version=n,b");
    expect(result.value.getEnvironment("PROTON_REMOTE_DEBUG_CMD")).toBe("trainer.exe");
    expect(result.value.toString()).toContain("%command% --launcher-skip");
    expect(result.value.isEnabled(dll("dinput8=n,b"))).toBe(true);
    const removed = result.value.setEnabled(dll("version=n,b"), false);
    expect(removed.ok).toBe(true);
    expect(removed.value.getEnvironment("WINEDLLOVERRIDES")).toBe("dinput8=n,b");
  });
  it("rejects an existing conflicting mode", () => {
    const original = LaunchOptions.parse('WINEDLLOVERRIDES="dinput8=b" %command%');
    const result = original.setEnabled(dll("dinput8=n,b"), true);
    expect(result.ok).toBe(false);
    expect(result.value.toString()).toBe(original.toString());
  });
  it("rejects dynamic and repeated assignments", () => {
    for (const source of ['WINEDLLOVERRIDES=$MY_DLLS %command%', 'WINEDLLOVERRIDES=a=b WINEDLLOVERRIDES=c=n %command%']) {
      const result=LaunchOptions.parse(source).setEnabled(dll("dinput8=n,b"),true);
      expect(result.ok).toBe(false);
      expect(result.value.toString()).toBe(source);
    }
  });
  it("does not edit read-only documents", () => {
    const original=LaunchOptions.parse("%command% && echo done");
    expect(original.setEnabled(dll("version=n,b"),true).ok).toBe(false);
  });
  it("merges DXVK HUD", () => {
    const r=LaunchOptions.parse("DXVK_HUD=fps %command%").setEnabled(env("DXVK_HUD","compiler"),true);
    expect(r.ok).toBe(true);
    expect(r.value.getEnvironment("DXVK_HUD")).toBe("fps,compiler");
  });
  it("preserves MangoHud config", () => {
    const r=LaunchOptions.parse("MANGOHUD_CONFIG=font_size=24 %command%").setEnabled(env("MANGOHUD_CONFIG","fps_limit=60"),true);
    expect(r.ok).toBe(true);
    expect(r.value.getEnvironment("MANGOHUD_CONFIG")).toBe("font_size=24,fps_limit=60");
  });
  it("classifies frame generation and finds exclusive peer", () => {
    const d={kind:"prefix" as const,command:"/home/deck/.local/bin/mako-run",argv:[]};
    const initial=LaunchOptions.parse("~/lsfg %command%");
    expect(groupOf(d)).toBe("Frame Generation");
    expect(checkPrefix(initial,d,true)).toBe(true);
    const result=initial.edit([...exclusivePeers(d).filter(p=>initial.isEnabled(p)).map(definition=>({kind:"disable" as const,definition})),{kind:"enable",definition:d}]);
    expect(result.ok).toBe(true);
    expect(result.value.toString()).toBe("/home/deck/.local/bin/mako-run %command%");
  });
});
