// SPDX-License-Identifier: GPL-3.0-or-later
import type { LaunchOptionDefinition, LaunchOptions } from "./options";
import { parseLaunchOptions } from "./parser";
export const groups = ["WINEDLLOVERRIDES", "Frame Generation", "Upscaling & Graphics", "Performance", "Monitoring", "Launcher", "Proton Compatibility", "Debug & LOG", "Custom"] as const;
export type Group = typeof groups[number];
const fg = ["~/lsfg", "~/.lsfg", "/home/deck/.lsfg", "/home/deck/lsfg", "/home/deck/.local/bin/mako-run"];
const opti = ["~/fgmod/fgmod", "~/fgmod/fgmod-uninstaller.sh"];
const api = ["-dx11","-dx12","-vulkan"];
const display = ["-fullscreen","-windowed","-borderless"];
const launch = ["--launcher-skip","-skipStartScreen","-novid",...api,...display];
const compat = ["PROTON_NO_NTSYNC","PROTON_NO_ESYNC","PROTON_DISABLE_NVAPI","PROTON_NO_D3D11","PROTON_NO_D3D10","PROTON_HEAP_DELAY_FREE","WINE_FULLSCREEN_INTEGER_SCALING"];
export const groupOf = (d: LaunchOptionDefinition): Group => {
  if(d.kind === "environment") {
    if(d.name === "WINEDLLOVERRIDES") return "WINEDLLOVERRIDES";
    if(d.name === "ENABLE_VKBASALT") return "Upscaling & Graphics";
    if(d.name === "MANGOHUD_CONFIG" && d.value.startsWith("fps_limit=")) return "Performance";
    if(["MANGOHUD","DXVK_HUD"].includes(d.name)) return "Monitoring";
    if(compat.includes(d.name)) return "Proton Compatibility";
    if(["PROTON_LOG","PROTON_LOG_DIR","DXVK_LOG_LEVEL","VKD3D_DEBUG","WINEDEBUG"].includes(d.name)) return "Debug & LOG";
  } else if(d.kind === "prefix") {
    if(fg.includes(d.command)) return "Frame Generation";
    if(opti.includes(d.command)) return "Upscaling & Graphics";
    if(d.command === "gamemoderun") return "Performance";
  } else if(launch.includes(d.flag)) return "Launcher";
  return "Custom";
};
export const exclusivePeers = (d: LaunchOptionDefinition): LaunchOptionDefinition[] => {
  if(d.kind === "prefix") {
    const set = fg.includes(d.command) ? fg : opti.includes(d.command) ? opti : [];
    return set.filter(x=>x!==d.command).map(command=>({kind:"prefix",command,argv:[]}));
  }
  if(d.kind === "argument") {
    const set = api.includes(d.flag) ? api : display.includes(d.flag) ? display : [];
    return set.filter(x=>x!==d.flag).map(flag=>({kind:"argument",flag,argv:[]}));
  }
  if(d.name === "MANGOHUD_CONFIG" && /^fps_limit=\d+$/.test(d.value)) return ["30","40","45","60","90","120"].filter(x=>"fps_limit="+x!==d.value).map(x=>({kind:"environment",name:d.name,value:"fps_limit="+x}));
  return [];
};
export const checkPrefix = (options: LaunchOptions, d: LaunchOptionDefinition, enable: boolean): boolean => {
  if (d.kind !== "prefix" || ![...fg,...opti,"gamemoderun"].includes(d.command)) return true;
  const prefixes = parseLaunchOptions(options.toString()).prefixes;
  const peers = exclusivePeers(d).flatMap(p=>p.kind==="prefix"?[p.command]:[]);
  if (!enable) return prefixes.every(p=>p.words[0]?.raw!==d.command || p.words.length===1);
  return prefixes.every(p=>[d.command,...peers].includes(p.words[0]?.raw ?? "") && p.words.length===1);
};
