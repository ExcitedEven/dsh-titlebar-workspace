<div align="center">

# dsh-titlebar-workspace

**A workspace switcher for the DeepSeek Harness Desktop titlebar.**

> Unofficial community plugin.

[![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md) [![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md)

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

![Workspace switcher in the titlebar (preview)](assets/titlebar-preview.png)

## Install

Install this directory as a profile bundle: through the plugin page, or by pointing `plugin_manager` at it. If the titlebar does not show it, restart the app.

```sh
dsh plugin --profile desktop add github:ExcitedEven/dsh-titlebar-workspace
```

## Usage

1. Click the workspace name in the titlebar to list every workspace.
2. Hover (or focus) a workspace to expand its conversations on the right.
3. Click a workspace to open its most relevant conversation: waiting first, then unread, then running, newest when tied; an empty workspace starts a new one.
4. Click a conversation to open it. "New conversation" reuses an existing blank instead of piling up empties, and the list stays open so the result is visible.
5. Each conversation row can be pinned/unpinned, archived/unarchived, or deleted from its hover icons or right-click menu; deletion asks for confirmation and cannot be undone. Archived conversations can be expanded from the "Archived" toggle at the bottom of the flyout.
6. Right-click a workspace row to delete the workspace: by default only the workspace is removed and the folder and conversations are kept (conversations move to "Ungrouped"); tick "Also permanently delete the N conversation(s) in this workspace" to delete them too.
7. Conversations left behind after a workspace is removed appear under "Ungrouped" and can be opened the same way; the group stays visible even when it only contains archived conversations.
8. Click outside, press `Esc`, or let a dialog open and the menu closes.

## Status

- **Yellow**: a workspace is waiting for you (approval, plan review, question).
- **Green**: a conversation finished and you have not read it.
- **Spinner**: a conversation is running.
- The chip carries the most urgent state across all workspaces, so a warning in another project is visible (hover names the workspace); each workspace row shows its own aggregate, and every conversation row its own dot.
- Blank conversations match the sidebar: only the current "New conversation" is listed; other blanks are hidden and never count toward a status or a click target.
- Pinned conversations come first; archived conversations are hidden by default and can be expanded from the "Archived" toggle.
- Subagent sessions stay hidden, matching the sidebar.

## Why the button is in the titlebar

The titlebar's native menu is built in the Electron main process and has no extension point for plugins. This plugin appends its control to the titlebar menu row instead: same size, font and hover color as the row's controls, so it reads as part of the titlebar, and the row moves it when the sidebar collapses — no measuring or polling. When that row is missing, the plugin renders nothing and does not affect other plugins.

The dropdown and flyout are mounted at the top of the page, so the right sidebar cannot cover them; they close when a real dialog opens.

## Requirements

- **Desktop only**: not rendered in a plain browser.
- `dsh >= 0.2.0` (`dsh.engines.dsh`).
- Zero runtime dependencies; source in TypeScript (`src/`), `lib/` is the `npm run build` output (committed, so a `link:` install needs no build).
- The control lives in the titlebar menu row, which moves it with the sidebar; there is no layout polling.
- Deleting a conversation is permanent and cannot be undone; deleting a workspace leaves its folder and conversations untouched unless you tick the option to delete its conversations.
- Restarting the app reloads the plugin; sessions and files stay on disk.

## Uninstall

Settings → Plugins → `dsh-titlebar-workspace` → disable or uninstall; the titlebar control disappears.

## File structure

| File               | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| `src/client.ts`    | Browser side: titlebar control, dropdown and flyout, dots, navigation |
| `src/index.ts`     | Host side: registers local routes for deleting conversations and workspaces, and performs cleanup through DSH's session-storage and workspace services |
| `lib/`             | `tsc` build output (`client.js`, `index.js`)                   |
| `cordis.patch.yml` | Bundle patch that inserts the entry                           |
| `test/`            | jsdom test: placement, layout change, dots, blank sessions, click targets, context menus, deletion |
| `tools/`           | Preview generator (renders the README image)                  |
| `assets/`          | README screenshot                                             |

## Development

```sh
npm install
npm run build     # src/ → lib/
npm test
npm run preview   # writes tools/titlebar-preview.html
```

## Acknowledgements

The deletion flow was informed by [`@michengai/dsh-archive-manager`](https://github.com/MichengAI/dsh-archive-manager) (Apache-2.0, MichengAI); the implementation is original.

## License

MIT
