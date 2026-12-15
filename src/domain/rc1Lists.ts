// SPDX-License-Identifier: GPL-3.0-or-later
export type ListName = "WINEDLLOVERRIDES" | "DXVK_HUD" | "MANGOHUD_CONFIG";
export const isListName = (name: string): name is ListName =>
  name === "WINEDLLOVERRIDES" || name === "DXVK_HUD" || name === "MANGOHUD_CONFIG";
type Entry = { key: string; raw: string; mode: string };
const parse = (name: ListName, value: string): Entry[] | undefined => {
  if (!value) return [];
  const result: Entry[] = [];
  if (name === "WINEDLLOVERRIDES") {
    for (const group of value.split(";")) {
      const m = /^([A-Za-z0-9_.*-]+(?:,[A-Za-z0-9_.*-]+)*)=(n,b|b,n|n|b|native,builtin|builtin,native|native|builtin|)$/.exec(group);
      if (!m) return undefined;
      const mode = m[2].replace(/native/g, "n").replace(/builtin/g, "b");
      for (const dll of m[1].split(",")) result.push({key:dll.toLowerCase().replace(/\.dll$/, ""), raw:dll+"="+m[2], mode});
    }
  } else {
    for (const raw of value.split(",")) {
      const m = /^([A-Za-z0-9_-]+)(?:=([A-Za-z0-9_.+:/-]+))?$/.exec(raw);
      if (!m || (name === "DXVK_HUD" && m[2] !== undefined)) return undefined;
      result.push({key:m[1], raw, mode:m[2] ?? ""});
    }
  }
  const seen = new Map<string,string>();
  for (const e of result) {
    if (seen.has(e.key) && seen.get(e.key) !== e.mode) return undefined;
    seen.set(e.key,e.mode);
  }
  return result;
};
export const listContains = (name: ListName, existing: string, desired: string): boolean => {
  const a = parse(name,existing), b = parse(name,desired);
  return !!a && !!b && b.length > 0 && b.every(e=>a.some(x=>x.key===e.key && x.mode===e.mode));
};
export const editList = (name: ListName, existing: string, desired: string, enabled: boolean): string | undefined => {
  const a = parse(name,existing), b = parse(name,desired);
  if (!a || !b || !b.length) return undefined;
  if (name === "DXVK_HUD" && enabled && [...a,...b].some(e=>["0","1","full"].includes(e.key)) && new Set([...a,...b].map(e=>e.key)).size>1) return undefined;
  if (enabled && b.some(e=>a.some(x=>x.key===e.key && x.mode!==e.mode))) return undefined;
  if (enabled && name === "WINEDLLOVERRIDES" && [...a,...b].some(e=>e.key.includes("*")) && !listContains(name,existing,desired)) return undefined;
  const output = enabled ? [...a,...b] : a.filter(x=>!b.some(e=>x.key===e.key && x.mode===e.mode));
  const unique = output.filter((e,i)=>output.findIndex(x=>x.key===e.key && x.mode===e.mode)===i);
  if (enabled ? listContains(name,existing,desired) : output.length===a.length) return existing;
  return unique.map(e=>e.raw).join(name === "WINEDLLOVERRIDES" ? ";" : ",");
};
