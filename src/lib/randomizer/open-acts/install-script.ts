/**
 * "Install starter characters.cmd": shipped next to the starter-saves folder so players
 * install the Open Acts starter characters with a double-click instead of copying files
 * into their save folder by hand.
 *
 * - The save folder is the mod's folder under Saved Games, which Windows can move (to
 *   OneDrive, another drive). The script reads the real location from the registry
 *   (User Shell Folders, the Saved Games known folder) the way the Archipelago client
 *   asks Windows for it, and falls back to %USERPROFILE%\Saved Games.
 * - It never overwrites a character that is already there, so running it again cannot
 *   wipe progress.
 * - D2RR_SAVE_DIR, when set, replaces the destination folder (tests use it).
 * - Plain cmd, no PowerShell, short enough to read before running it.
 */

/** Saved Games known folder (FOLDERID_SavedGames). */
const SAVED_GAMES_GUID = '{4C5C32FF-BB9D-43b0-B5B4-2D72E54EAAA4}';

/** The script's file name in the zip. */
export const INSTALL_SCRIPT_NAME = 'Install starter characters.cmd';

/**
 * The script for a mod whose saves live in Saved Games\Diablo II Resurrected\mods\<savepath>,
 * or null when the folder name has characters cmd could misread (the README's manual
 * steps still cover that mod).
 */
export function starterInstallScript(savepath: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(savepath)) return null;
  return [
    '@echo off',
    'rem D2R Randomizer: copies the Open Acts starter characters into this mod\'s save folder.',
    'rem Characters that are already there are never replaced.',
    'setlocal',
    'set "SAVED="',
    `for /f "tokens=2,*" %%A in ('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders" /v "${SAVED_GAMES_GUID}" 2^>nul ^| find "REG_"') do set "SAVED=%%B"`,
    'if defined SAVED call set "SAVED=%SAVED%"',
    'if not defined SAVED set "SAVED=%USERPROFILE%\\Saved Games"',
    `set "DEST=%SAVED%\\Diablo II Resurrected\\mods\\${savepath}"`,
    'if defined D2RR_SAVE_DIR set "DEST=%D2RR_SAVE_DIR%"',
    'if not exist "%~dp0starter-saves\\*.d2s" (',
    '  echo Could not find the starter-saves folder next to this file.',
    '  echo Run it from the mod folder you extracted from the zip.',
    '  goto done',
    ')',
    'if not exist "%DEST%" mkdir "%DEST%"',
    'if not exist "%DEST%" (',
    '  echo Could not create "%DEST%".',
    '  goto done',
    ')',
    'echo Installing starter characters into:',
    'echo   %DEST%',
    'echo.',
    'for %%F in ("%~dp0starter-saves\\*.d2s") do (',
    '  if exist "%DEST%\\%%~nxF" (',
    '    echo   %%~nF is already installed - kept as it is',
    '  ) else (',
    '    copy "%%~fF" "%DEST%\\" >nul && echo   %%~nF installed || echo   %%~nF could not be copied',
    '  )',
    ')',
    'echo.',
    'echo Done. Start the mod and pick one of these characters.',
    ':done',
    'echo.',
    'pause',
    '',
  ].join('\r\n');
}
