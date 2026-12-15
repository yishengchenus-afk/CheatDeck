import { DialogButton, Focusable, showModal } from "@decky/ui";
import { callable } from "@decky/api";
import { type CSSProperties, type FC, useState } from "react";
import { checkPrefix, exclusivePeers, groupOf, groups, type Group } from "../domain/rc1Catalog";
import { isListName } from "../domain/rc1Lists";
import { sendNotice } from "../infra/decky";
import { t } from "../utils/translate";

import { AddOptionButton, CustomOptionItem, LaunchOptionsPreview } from "../components";
import type { CustomOption } from "../domain/settings";
import { useOptions, useSettings } from "../hooks";
import { AddCustomOption, EditCustomOption } from "../modals";

const layoutStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
} satisfies CSSProperties;

const listStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
} satisfies CSSProperties;

const groupLabels = {
  WINEDLLOVERRIDES: "RC1_GROUP_DLL", "Frame Generation": "RC1_GROUP_FG",
  "Upscaling & Graphics": "RC1_GROUP_GRAPHICS", Performance: "RC1_GROUP_PERFORMANCE",
  Monitoring: "RC1_GROUP_MONITORING", Launcher: "RC1_GROUP_LAUNCHER",
  "Proton Compatibility": "RC1_GROUP_COMPAT", "Debug & LOG": "RC1_GROUP_DEBUG", Custom: "RC1_GROUP_CUSTOM",
} as const;
const toolExists = callable<[string], boolean>("rc1_tool_exists");
const Custom: FC = () => {
  // Launch options from current game details
  const { options, editable, applyEdit } = useOptions();
  // Custom options from users' plugin settings
  const { customOptions, saveCustomOptions } = useSettings();
  const [expanded, setExpanded] = useState<Group[]>(["WINEDLLOVERRIDES", "Frame Generation", "Custom"]);
  const toggleOption = async (option: CustomOption, enabled: boolean) => {
    const definition = option.definition;
    if (!editable || !checkPrefix(options, definition, enabled)) {
      sendNotice(t("RC1_CONFLICT"));
      return;
    }
    if (definition.kind === "environment") {
      const dll = options.getEnvironment("WINEDLLOVERRIDES") ?? "";
      const noD3d11 = options.getEnvironment("PROTON_NO_D3D11") === "1";
      const noD3d10 = options.getEnvironment("PROTON_NO_D3D10") === "1";
      const conflict = enabled && (
        (definition.name === "DXVK_HUD" && options.getEnvironment("PROTON_USE_WINED3D") === "1") ||
        (definition.name === "PROTON_NO_D3D11" && /(?:^|[;,])d3d11(?:\.dll)?[=,]/i.test(dll)) ||
        (definition.name === "PROTON_NO_D3D10" && /(?:^|[;,])(?:dxgi|d3d10)(?:\.dll)?[=,]/i.test(dll)) ||
        (definition.name === "WINEDLLOVERRIDES" && ((noD3d11 && /(?:^|[;,])d3d11(?:\.dll)?[=,]/i.test(definition.value)) || (noD3d10 && /(?:^|[;,])(?:dxgi|d3d10)(?:\.dll)?[=,]/i.test(definition.value))))
      );
      const needsHudOffGuard = !enabled && definition.name === "MANGOHUD" && /(?:^|,)fps_limit=/.test(options.getEnvironment("MANGOHUD_CONFIG") ?? "");
      if (conflict || needsHudOffGuard) {
        sendNotice(t("RC1_CONFLICT"));
        return;
      }
    }
    const peers = enabled ? exclusivePeers(definition).filter((peer) => options.isEnabled(peer)) : [];
    if (peers.some((peer) => !checkPrefix(options, peer, false))) {
      sendNotice(t("RC1_CONFLICT"));
      return;
    }
    if (option.id.startsWith("rc1-preset-") && definition.kind === "environment" && !isListName(definition.name) &&
        options.hasEnvironment(definition.name) && !options.isEnabled(definition)) {
      sendNotice(t("RC1_CONFLICT"));
      return;
    }
    if (enabled && definition.kind === "prefix" && groupOf(definition) !== "Custom") {
      try {
        if (!(await toolExists(definition.command))) {
          sendNotice(t("RC1_TOOL_MISSING"));
          return;
        }
      } catch {
        sendNotice(t("RC1_TOOL_MISSING"));
        return;
      }
    }
    const edits = peers.map((peer) => ({kind: "disable" as const, definition: peer}));
    const needsHud = enabled && definition.kind === "environment" && definition.name === "MANGOHUD_CONFIG" && definition.value.startsWith("fps_limit=");
    if (needsHud && options.hasEnvironment("MANGOHUD") && options.getEnvironment("MANGOHUD") !== "1") {
      sendNotice(t("RC1_CONFLICT"));
      return;
    }
    const result = options.edit([
      ...edits,
      ...(needsHud ? [{kind: "enable" as const, definition: {kind: "environment" as const, name: "MANGOHUD", value: "1"}}] : []),
      {kind: enabled ? "enable" : "disable", definition},
    ]);
    applyEdit(result);
  };

  const updateOption = (option: CustomOption, updatedOption: CustomOption) => {
    if (options.isEnabled(option.definition) && (groupOf(option.definition) !== "Custom" || groupOf(updatedOption.definition) !== "Custom") &&
        JSON.stringify(option.definition) !== JSON.stringify(updatedOption.definition)) {
      sendNotice(t("RC1_DISABLE_BEFORE_EDIT"));
      return false;
    }
    const result = options.replaceDefinition(option.definition, updatedOption.definition);
    if (!result.ok || !applyEdit(result)) return false;

    void saveCustomOptions(customOptions.map((current) => (current.id === option.id ? updatedOption : current)));
    return true;
  };

  const deleteOption = (option: CustomOption, id: string) => {
    if (!editable) {
      void saveCustomOptions(customOptions.filter((current) => current.id !== id));
      return true;
    }

    if (!checkPrefix(options, option.definition, false)) {
      sendNotice(t("RC1_CONFLICT"));
      return false;
    }
    const result = options.setEnabled(option.definition, false);
    if (!result.ok || !applyEdit(result)) return false;

    void saveCustomOptions(customOptions.filter((current) => current.id !== id));
    return true;
  };

  const openEditModal = (option: CustomOption) => {
    showModal(
      <EditCustomOption
        option={option}
        onUpdate={(updatedOption) => updateOption(option, updatedOption)}
        onDelete={(id) => deleteOption(option, id)}
      />,
      window,
    );
  };

  return (
    <Focusable style={layoutStyle}>
      {customOptions.length > 0 && <LaunchOptionsPreview />}

      {customOptions.length > 0 && (
        <div style={listStyle}>
          {groups.map((group) => {
            const rows = customOptions.filter((option) => groupOf(option.definition) === group);
            if (!rows.length) return null;
            const open = expanded.includes(group);
            const count = rows.filter((option) => options.isEnabled(option.definition)).length;
            return (
              <Focusable key={group} style={listStyle}>
                <DialogButton onClick={() => setExpanded((current) => open ? current.filter((item) => item !== group) : [...current, group])}>
                  {open ? "▾" : "▸"} {t(groupLabels[group])} ({count}/{rows.length})
                </DialogButton>
                {open && rows.map((option) => (
                  <CustomOptionItem
                    key={option.id}
                    option={option}
                    disabled={!editable}
                    checked={options.isEnabled(option.definition)}
                    onToggle={(enabled) => { void toggleOption(option, enabled); }}
                    onEdit={() => openEditModal(option)}
                  />
                ))}
              </Focusable>
            );
          })}
        </div>
      )}

      <AddOptionButton
        onClick={() => {
          showModal(<AddCustomOption onAdd={(option) => saveCustomOptions([...customOptions, option])} />, window);
        }}
      />
    </Focusable>
  );
};

export default Custom;
