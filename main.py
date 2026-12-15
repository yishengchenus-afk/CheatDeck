#!/usr/bin/env python

import logging
import json
import os
import shutil
import typing

import decky  # type: ignore
from settings import SettingsManager  # type: ignore

# Setup environment variables
settingsDir = decky.DECKY_PLUGIN_SETTINGS_DIR
loggingDir = decky.DECKY_PLUGIN_LOG_DIR

# Setup backend logger
logger = decky.logger
logger.setLevel(logging.DEBUG)
logger.info("[backend] Settings path: {}".format(settingsDir))

settings = SettingsManager(name="settings", settings_directory=settingsDir)
settings.read()


class SetSettingOptions(typing.TypedDict):
    key: str
    value: typing.Any


class GetSettingOptions(typing.TypedDict):
    key: str
    defaults: typing.Any


class Plugin:
    @classmethod
    async def _main(cls):
        logger.info("[backend] Loading CheatDeck!")

    @classmethod
    async def _unload(cls):
        logger.info("[backend] Unloading CheatDeck!")

    @classmethod
    async def _uninstall(cls):
        logger.info("[backend] Uninstalling CheatDeck!")

    @classmethod
    async def read_settings(cls):
        logger.info("[backend] Reading settings")
        return settings.read()

    @classmethod
    async def commit_settings(cls):
        logger.info("[backend] Saving settings")
        return settings.commit()

    @classmethod
    async def get_setting(cls, data: GetSettingOptions):
        value = settings.getSetting(data["key"], data["defaults"])
        logger.info("[backend] Get {}: {}".format(data["key"], value))
        return value

    @classmethod
    async def set_setting(cls, data: SetSettingOptions):
        logger.info("[backend] Set {}: {}".format(data["key"], data["value"]))
        return settings.setSetting(data["key"], data["value"])

    @classmethod
    async def _migration_v6(cls):
        if settings.getSetting("CustomOptionsV6", None) is not None:
            return

        logger.info("[backend] Initializing custom option presets")
        settings.setSetting("CustomOptionsV6", [
            {
                "id": "preset-lossless-scaling",
                "label": "LSFG-VK Frame Generation",
                "definition": {
                    "kind": "prefix",
                    "command": "~/lsfg",
                    "argv": [],
                },
            },
            {
                "id": "preset-framegen-patch",
                "label": "Enable OptiScaler",
                "definition": {
                    "kind": "prefix",
                    "command": "~/fgmod/fgmod",
                    "argv": [],
                },
            },
            {
                "id": "preset-framegen-unpatch",
                "label": "Disable OptiScaler",
                "definition": {
                    "kind": "prefix",
                    "command": "~/fgmod/fgmod-uninstaller.sh",
                    "argv": [],
                },
            },
        ])

    @classmethod
    async def _migration(cls):
        await cls._migration_v6()
        if settings.getSetting("RC1PresetsMigrated", False):
            return
        existing = settings.getSetting("CustomOptionsV6", [])
        if not isinstance(existing, list):
            logger.warning("RC1: unexpected custom option format; migration skipped")
            return
        presets = json.loads('''[{"label":"DInput8 / Rampage (ASI)","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"dinput8=n,b"},"id":"rc1-preset-01"},{"label":"dinput.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"dinput=n,b"},"id":"rc1-preset-02"},{"label":"version.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"version=n,b"},"id":"rc1-preset-03"},{"label":"winhttp.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"winhttp=n,b"},"id":"rc1-preset-04"},{"label":"winmm.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"winmm=n,b"},"id":"rc1-preset-05"},{"label":"dsound.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"dsound=n,b"},"id":"rc1-preset-06"},{"label":"dxgi.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"dxgi=n,b"},"id":"rc1-preset-07"},{"label":"d3d9.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"d3d9=n,b"},"id":"rc1-preset-08"},{"label":"d3d11.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"d3d11=n,b"},"id":"rc1-preset-09"},{"label":"d3d12.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"d3d12=n,b"},"id":"rc1-preset-10"},{"label":"ddraw.dll","definition":{"kind":"environment","name":"WINEDLLOVERRIDES","value":"ddraw=n,b"},"id":"rc1-preset-11"},{"label":"MAKO","definition":{"kind":"prefix","command":"/home/deck/.local/bin/mako-run","argv":[]},"id":"rc1-preset-12"},{"label":"vkBasalt","definition":{"kind":"environment","name":"ENABLE_VKBASALT","value":"1"},"id":"rc1-preset-13"},{"label":"GameMode","definition":{"kind":"prefix","command":"gamemoderun","argv":[]},"id":"rc1-preset-14"},{"label":"MangoHud","definition":{"kind":"environment","name":"MANGOHUD","value":"1"},"id":"rc1-preset-15"},{"label":"FPS Limit 30 (MangoHud)","definition":{"kind":"environment","name":"MANGOHUD_CONFIG","value":"fps_limit=30"},"id":"rc1-preset-16"},{"label":"FPS Limit 40 (MangoHud)","definition":{"kind":"environment","name":"MANGOHUD_CONFIG","value":"fps_limit=40"},"id":"rc1-preset-17"},{"label":"FPS Limit 45 (MangoHud)","definition":{"kind":"environment","name":"MANGOHUD_CONFIG","value":"fps_limit=45"},"id":"rc1-preset-18"},{"label":"FPS Limit 60 (MangoHud)","definition":{"kind":"environment","name":"MANGOHUD_CONFIG","value":"fps_limit=60"},"id":"rc1-preset-19"},{"label":"FPS Limit 90 (MangoHud)","definition":{"kind":"environment","name":"MANGOHUD_CONFIG","value":"fps_limit=90"},"id":"rc1-preset-20"},{"label":"FPS Limit 120 (MangoHud)","definition":{"kind":"environment","name":"MANGOHUD_CONFIG","value":"fps_limit=120"},"id":"rc1-preset-21"},{"label":"DXVK FPS","definition":{"kind":"environment","name":"DXVK_HUD","value":"fps"},"id":"rc1-preset-22"},{"label":"DXVK GPU Info","definition":{"kind":"environment","name":"DXVK_HUD","value":"devinfo"},"id":"rc1-preset-23"},{"label":"DXVK Shader Compiler","definition":{"kind":"environment","name":"DXVK_HUD","value":"compiler"},"id":"rc1-preset-24"},{"label":"CDPR Skip Launcher","definition":{"kind":"argument","flag":"--launcher-skip","argv":[]},"id":"rc1-preset-25"},{"label":"Cyberpunk Skip Start","definition":{"kind":"argument","flag":"-skipStartScreen","argv":[]},"id":"rc1-preset-26"},{"label":"Skip Intro (game-specific)","definition":{"kind":"argument","flag":"-novid","argv":[]},"id":"rc1-preset-27"},{"label":"DirectX 11 (game-specific)","definition":{"kind":"argument","flag":"-dx11","argv":[]},"id":"rc1-preset-28"},{"label":"DirectX 12 (game-specific)","definition":{"kind":"argument","flag":"-dx12","argv":[]},"id":"rc1-preset-29"},{"label":"Vulkan (game-specific)","definition":{"kind":"argument","flag":"-vulkan","argv":[]},"id":"rc1-preset-30"},{"label":"Fullscreen (game-specific)","definition":{"kind":"argument","flag":"-fullscreen","argv":[]},"id":"rc1-preset-31"},{"label":"Windowed (game-specific)","definition":{"kind":"argument","flag":"-windowed","argv":[]},"id":"rc1-preset-32"},{"label":"Borderless (game-specific)","definition":{"kind":"argument","flag":"-borderless","argv":[]},"id":"rc1-preset-33"},{"label":"Disable NTSYNC","definition":{"kind":"environment","name":"PROTON_NO_NTSYNC","value":"1"},"id":"rc1-preset-34"},{"label":"Disable ESYNC (legacy)","definition":{"kind":"environment","name":"PROTON_NO_ESYNC","value":"1"},"id":"rc1-preset-35"},{"label":"Disable NVAPI","definition":{"kind":"environment","name":"PROTON_DISABLE_NVAPI","value":"1"},"id":"rc1-preset-36"},{"label":"Disable D3D11","definition":{"kind":"environment","name":"PROTON_NO_D3D11","value":"1"},"id":"rc1-preset-37"},{"label":"Disable D3D10","definition":{"kind":"environment","name":"PROTON_NO_D3D10","value":"1"},"id":"rc1-preset-38"},{"label":"Heap Delay Free","definition":{"kind":"environment","name":"PROTON_HEAP_DELAY_FREE","value":"1"},"id":"rc1-preset-39"},{"label":"Integer Scaling","definition":{"kind":"environment","name":"WINE_FULLSCREEN_INTEGER_SCALING","value":"1"},"id":"rc1-preset-40"},{"label":"Proton LOG","definition":{"kind":"environment","name":"PROTON_LOG","value":"1"},"id":"rc1-preset-41"},{"label":"DXVK Debug","definition":{"kind":"environment","name":"DXVK_LOG_LEVEL","value":"debug"},"id":"rc1-preset-42"},{"label":"VKD3D Debug","definition":{"kind":"environment","name":"VKD3D_DEBUG","value":"info"},"id":"rc1-preset-43"},{"label":"Wine Debug (errors)","definition":{"kind":"environment","name":"WINEDEBUG","value":"err+all"},"id":"rc1-preset-44"},{"label":"Proton LOG Directory (editable)","definition":{"kind":"environment","name":"PROTON_LOG_DIR","value":"/home/deck"},"id":"rc1-preset-45"}]''')
        merged = list(existing)
        for preset in presets:
            if not any(
                isinstance(item, dict) and (
                    item.get("id") == preset["id"] or item.get("definition") == preset["definition"]
                ) for item in merged
            ):
                merged.append(preset)
        if settings.getSetting("CustomOptionsV6BeforeRC1", None) is None:
            settings.setSetting("CustomOptionsV6BeforeRC1", existing)
        settings.setSetting("CustomOptionsV6", merged)
        settings.setSetting("RC1PresetsMigrated", True)

    @classmethod
    async def rc1_tool_exists(cls, command: str):
        allowed = {
            "~/lsfg", "~/.lsfg", "/home/deck/.lsfg", "/home/deck/lsfg",
            "/home/deck/.local/bin/mako-run", "~/fgmod/fgmod",
            "~/fgmod/fgmod-uninstaller.sh", "gamemoderun"
        }
        if command not in allowed:
            return False
        if command == "gamemoderun":
            return shutil.which(command, path="/usr/local/bin:/usr/bin:/bin") is not None
        if command.startswith("~/"):
            command = os.path.join(decky.DECKY_USER_HOME, command[2:])
        return os.path.isfile(command) and os.access(command, os.X_OK)

    @classmethod
    async def get_env(cls, env: str):
        return getattr(decky, env)
