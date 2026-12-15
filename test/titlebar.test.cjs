// DOM integration smoke test for dsh-titlebar-workspace: mounts the chip in
// jsdom the way the app would (inside the preload's shadow menubar) and checks
// the two-pane menu (workspaces + conversations), per-conversation dots and the
// two actions.

const { JSDOM } = require("jsdom");
const React = require("react");
const { createRoot } = require("react-dom/client");

const dom = new JSDOM(
  `<!doctype html><html lang="zh-CN" data-windows-titlebar=""><head></head><body>
     <div id="menu-host" data-windows-menu=""></div>
     <div id="hidden-dialog" role="dialog" aria-modal="true"></div>
     <div id="root"></div>
   </body></html>`,
  { pretendToBeVisual: true, url: "https://example.test/" },
);

const { window } = dom;
global.window = window;
global.document = window.document;
global.Element = window.Element;
global.MutationObserver = window.MutationObserver;
// jsdom has no ResizeObserver: the plugin falls back to polling + resize.

const host = window.document.getElementById("menu-host");
// The desktop preload puts the menubar inside the host's shadow root.
const shadow = host.attachShadow({ mode: "open" });
const menubar = window.document.createElement("div");
menubar.setAttribute("role", "menubar");
shadow.appendChild(menubar);
let hostRight = 120;
const rect = (left, top, width, height) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
  width,
  height,
  x: left,
  y: top,
  toJSON() {},
});
// jsdom does not lay out, so give every element the geometry the browser would.
window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  if (this.id === "menu-host") return rect(hostRight - 72, 0, 72, 40);
  const className = typeof this.className === "string" ? this.className : "";
  if (className.indexOf("tbw-menu") >= 0) return rect(Number.parseFloat(this.style.left) || 0, 40, 216, 140);
  if (className.indexOf("tbw-sub") >= 0) return rect(Number.parseFloat(this.style.left) || 0, Number.parseFloat(this.style.top) || 0, 300, 160);
  if (className.indexOf("tbw-item") >= 0 || className.indexOf("tbw-button") >= 0) return rect(124, 60, 200, 32);
  if (this.id === "visible-dialog") return rect(200, 200, 320, 200);
  return rect(0, 0, 0, 0);
};
window.Element.prototype.getClientRects = function getClientRects() {
  const box = this.getBoundingClientRect();
  return box.width > 0 && box.height > 0 ? [box] : [];
};

const loaded = [];
window.__ModuleLoader__ = {
  load(definition) {
    loaded.push(definition);
  },
};

const primitives = {
  IconNewChatOutlineRegular: (props) => React.createElement("svg", { "data-icon": "new-chat", width: props.size, height: props.size }),
  IconPinOutlineRegular: (props) => React.createElement("svg", { "data-icon": "pin", width: props.size, height: props.size }),
  IconPinFillRegular: (props) => React.createElement("svg", { "data-icon": "pin-fill", width: props.size, height: props.size }),
  IconArchiveOutlineRegular: (props) => React.createElement("svg", { "data-icon": "archive", width: props.size, height: props.size }),
  IconUnarchiveOutlineRegular: (props) => React.createElement("svg", { "data-icon": "unarchive", width: props.size, height: props.size }),
  StateDot: (props) => React.createElement("span", { "data-state-dot": props.state }),
};

require("../lib/client.js");
if (loaded.length !== 1) throw new Error(`expected one bundle, got ${loaded.length}`);
const definition = loaded[0];
if (definition.id !== "dsh-titlebar-workspace") throw new Error(`unexpected id ${definition.id}`);
const exportsObject = definition.factory((name) => {
  if (name === "react") return React;
  if (name === "react-dom") return require("react-dom");
  if (name === "@deepseek-ai/dsh-client-ui-primitives") return primitives;
  throw new Error(`unexpected require: ${name}`);
});

const registrations = [];
const calls = [];
const actions = [];
const deletes = [];
const workspaceDeletes = [];
const sessionActions = {
  pinSession: (sessionId) => {
    actions.push(`pin:${sessionId}`);
    return Promise.resolve({ ok: true });
  },
  unpinSession: (sessionId) => {
    actions.push(`unpin:${sessionId}`);
    return Promise.resolve({ ok: true });
  },
  archiveSession: (sessionId) => {
    actions.push(`archive:${sessionId}`);
    return Promise.resolve({ ok: true });
  },
  unarchiveSession: (sessionId) => {
    actions.push(`unarchive:${sessionId}`);
    return Promise.resolve({ ok: true });
  },
};
const ctx = {
  effect(effect) {
    effect();
    return () => {};
  },
  locale: {
    register(namespace, dictionaries) {
      if (!dictionaries.zh || !dictionaries.en) throw new Error("locale dictionaries incomplete");
    },
    bind: () => (key) => key,
  },
  slots: {
    inject(_slot, factory) {
      factory();
    },
    register(declaration, component) {
      registrations.push({ declaration, component });
      return () => {};
    },
  },
  uiWorkspace: {
    openSession(sessionId) {
      calls.push(`open:${sessionId}`);
      return Promise.resolve();
    },
    startSession(workspaceId) {
      calls.push(`new:${workspaceId}`);
      return Promise.resolve();
    },
  },
  workspaces: sessionActions,
};
exportsObject.apply(ctx);

const registration = registrations.find((entry) => entry.declaration.name === "shell.overlay");
if (registration === void 0) throw new Error("shell.overlay occupant was not registered");
if (registration.declaration.id !== "titlebar-workspace") throw new Error("unexpected cell id");

const zh = {
  "chip.aria": "当前工作区：{name}，打开工作区菜单",
  "chip.choose": "选择工作区",
  "chip.untitled": "未命名工作区",
  "menu.workspaces": "工作区",
  "menu.sessions": "对话",
  "menu.new": "新建对话",
  "menu.empty": "还没有工作区",
  "menu.emptySessions": "还没有对话",
  "menu.ungrouped": "未分组",
  "menu.archived": "已归档",
  "menu.hideArchived": "收起已归档",
  "action.pin": "置顶",
  "action.unpin": "取消置顶",
  "action.archive": "归档",
  "action.unarchive": "取消归档",
  "action.delete": "删除",
  "menu.deleteTitle": "删除已归档会话？",
  "menu.deleteDesc": "「{name}」的会话日志将被永久删除，无法恢复。",
  "menu.deleteConfirm": "永久删除",
  "menu.deleteCancel": "取消",
  "menu.deleteWorkspace": "删除工作区…",
  "menu.deleteWorkspaceTitle": "删除工作区？",
  "menu.deleteWorkspaceDesc": "将把“{name}”从工作区列表中移除，文件夹不受影响。",
  "menu.deleteWorkspaceSessions": "同时永久删除该工作区内的 {count} 个会话",
  "menu.deleteWorkspaceHintKeep": "内部会话将保留，并显示在「未分组」下。",
  "menu.deleteWorkspaceHintDelete": "该工作区内的会话将被永久删除，无法恢复。",
  "menu.deleteWorkspaceConfirm": "删除工作区",
  "menu.current": "当前工作区",
  "session.new": "新对话",
  "session.untitled": "未命名对话",
  "status.warning": "等待你处理",
  "status.ongoing": "运行中",
  "status.done": "刚完成",
};
const t = (key, params) => (zh[key] ?? key).replace("{name}", params === undefined ? "" : String(params.name));

const workspaces = {
  phase: "ready",
  archivedSessionIds: ["s13"],
  pinnedSessionIds: ["s2"],
  items: [
    { workspaceId: "w1", title: "working-project", sessionIds: ["s1", "s2", "s5", "s8", "s9", "s13", "s15"], path: "/home/user/projects/working-project" },
    { workspaceId: "w2", title: "pending-project", sessionIds: ["s3"], path: "/home/user/projects/pending-project" },
    { workspaceId: "w3", title: "running-project", sessionIds: ["s4"], path: "/home/user/projects/running-project" },
    { workspaceId: "w4", title: "tie-project", sessionIds: ["s6", "s7"], path: "/home/user/projects/tie-project" },
    { workspaceId: "w5", title: "empty-project", sessionIds: ["s10"], path: "/home/user/projects/empty-project" },
  ],
};
const sessions = {
  byId: {
    s1: { id: "s1", title: "done-session", updatedAt: 300, retainedBy: {} },
    s2: { id: "s2", title: "old-session", updatedAt: 100, retainedBy: {} },
    s3: { id: "s3", title: "pending-session", updatedAt: 200, retainedBy: {} },
    s4: { id: "s4", title: "running-session", updatedAt: 250, retainedBy: {} },
    s5: { id: "s5", title: "another-running-session", updatedAt: 400, retainedBy: {} },
    s6: { id: "s6", title: "done-a", updatedAt: 500, retainedBy: {} },
    s7: { id: "s7", title: "done-b", updatedAt: 600, retainedBy: {} },
    s8: { id: "s8", blank: true, updatedAt: 900, retainedBy: {} },
    s9: { id: "s9", blank: true, updatedAt: 950, retainedBy: { mainView: 1 } },
    s10: { id: "s10", blank: true, updatedAt: 960, retainedBy: {} },
    s11: { id: "s11", title: "stray-done", updatedAt: 700, retainedBy: {} },
    s12: { id: "s12", title: "stray-running", updatedAt: 650, retainedBy: {} },
    s13: { id: "s13", title: "archived-session", updatedAt: 800, retainedBy: {} },
    s14: { id: "s14", title: "side-subagent", origin: "subagent", updatedAt: 750, retainedBy: {} },
    s15: { id: "s15", title: "subagent-in-workspace", origin: "subagent", updatedAt: 780, retainedBy: {} },
  },
};
const statuses = new Map([
  ["s1", { running: false, completionUnread: true }],
  ["s2", { running: false }],
  ["s3", { running: false, pendingInteraction: { kind: "approval" } }],
  ["s4", { running: true }],
  ["s5", { running: true }],
  ["s6", { running: false, completionUnread: true }],
  ["s7", { running: false, completionUnread: true }],
  ["s11", { running: false, completionUnread: true }],
  ["s12", { running: true }],
  ["s14", { running: false, pendingInteraction: { kind: "approval" } }],
  ["s15", { running: false, pendingInteraction: { kind: "approval" } }],
]);

const component = registration.component;
const container = window.document.getElementById("root");
const root = createRoot(container);
root.render(
  React.createElement(component, {
    useWorkspaces: (selector) => selector(workspaces),
    useSessions: (selector) => selector(sessions),
    useSessionStatus: (selector) => selector(statuses),
    openSession: (sessionId) => {
      calls.push(`open:${sessionId}`);
      return Promise.resolve();
    },
    newSession: (workspaceId) => {
      calls.push(`new:${workspaceId}`);
      return Promise.resolve();
    },
    useSessionAccess: () => true,
    deleteSession: (sessionId) => {
      deletes.push(sessionId);
      return Promise.resolve({ ok: true });
    },
    deleteWorkspace: (workspaceId, deleteSessions) => {
      workspaceDeletes.push([workspaceId, deleteSessions]);
      return Promise.resolve({ ok: true });
    },
    ...sessionActions,
    t,
  }),
);

const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
const dots = (row) => {
  const dot = row.querySelector("[data-state-dot]");
  return dot === null ? "idle" : dot.getAttribute("data-state-dot");
};

(async () => {
  await wait(90);

  const chip = shadow.querySelector(".tbw-button");
  if (chip === null) throw new Error("chip button did not render");
  if (chip.textContent !== "working-project") throw new Error(`unexpected chip label: ${chip.textContent}`);
  const rootEl = shadow.querySelector(".tbw-root");
  if (rootEl === null) throw new Error("chip root did not render");
  if (!menubar.contains(rootEl)) throw new Error("chip is not inside the shadow menubar");
  // The chip reports the roster-wide highest state (a warning in another workspace).
  if (dots(chip) !== "warning") throw new Error(`chip dot: ${dots(chip)}`);
  // ...and it must draw it inline: the shadow root has no app stylesheet.
  const chipDot = chip.querySelector("[data-state-dot]");
  if (chipDot === null || !/background/.test(chipDot.getAttribute("style") || "")) {
    throw new Error("chip dot must be inline-styled");
  }

  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);

  let menu = window.document.querySelector(".tbw-menu");
  if (menu === null) throw new Error("menu did not open");
  if (menu.style.left !== "124px") throw new Error(`unexpected menu left: ${menu.style.left}`);

  let workspaceRows = [...menu.querySelectorAll("[role=menuitem]")];
  if (workspaceRows.length !== 6) throw new Error(`expected 6 workspace rows, got ${workspaceRows.length}`);
  const rowStates = workspaceRows.map(dots);
  if (rowStates.join(",") !== "done,warning,ongoing,done,idle,done") throw new Error(`workspace dots: ${rowStates.join(",")}`);
  if (workspaceRows[0].getAttribute("data-current") !== "true") throw new Error("current workspace not marked");

  // The flyout mirrors the sidebar: current blank first as "新对话", other blanks hidden.
  let sessionsPane = window.document.querySelector(".tbw-sub");
  if (sessionsPane === null) throw new Error("flyout did not open");
  if (sessionsPane.style.left !== "342px") throw new Error(`flyout should sit right of the menu: ${sessionsPane.style.left}`);
  let sessionRows = [...sessionsPane.querySelectorAll("[role=menuitem]")];
  if (sessionRows.map((row) => row.textContent).join("|") !== "新对话|old-session|done-session|another-running-session") {
    throw new Error(`unexpected first pane: ${sessionRows.map((row) => row.textContent).join("|")}`);
  }
  if (sessionRows.map(dots).join(",") !== "idle,idle,done,ongoing") throw new Error(`session dots: ${sessionRows.map(dots).join(",")}`);
  if (sessionRows.some((row) => row.textContent === "subagent-in-workspace")) throw new Error("subagent leaked into the flyout");

  const rowByNameInitial = (name) => {
    const main = [...sessionsPane.querySelectorAll('[role="menuitem"]')].find((row) => row.textContent === name);
    return main === undefined ? null : main.closest(".tbw-session");
  };

  // No extra pinned marker: the inline pin button's filled icon shows the state.
  if (rowByNameInitial("old-session") === null) throw new Error("pinned row missing");
  if (sessionsPane.querySelector('[data-pin]') !== null) throw new Error("extra pinned marker should be gone");
  if (rowByNameInitial("done-session").querySelector('.tbw-rowAction[data-action="pin"]') === null) throw new Error("inline pin button missing");
  if (rowByNameInitial("done-session").querySelector('.tbw-rowAction[data-action="archive"]') === null) throw new Error("inline archive button missing");
  if (rowByNameInitial("old-session").querySelector('.tbw-rowAction[data-action="pin"]') === null) throw new Error("pinned row inline pin button missing");

  // Right-click menu carries pin / archive / delete.
  const rowByName = (name) => {
    const main = [...sessionsPane.querySelectorAll('[role="menuitem"]')].find((row) => row.textContent === name);
    return main === undefined ? null : main.closest(".tbw-session");
  };
  const openSessionMenu = async (name) => {
    const row = rowByName(name);
    if (row === null) throw new Error(`session row missing: ${name}`);
    row.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 120, clientY: 120 }));
    await wait(25);
    const menu = window.document.querySelector(".tbw-ctx");
    if (menu === null) throw new Error(`session context menu missing for ${name}`);
    return menu;
  };
  const menuItem = (menu, action) => menu.querySelector(`[data-action="${action}"]`);

  let sessionMenu = await openSessionMenu("done-session");
  if (menuItem(sessionMenu, "pin") === null || menuItem(sessionMenu, "archive") === null) throw new Error("pin/archive items missing");
  if (menuItem(sessionMenu, "delete") === null) throw new Error("delete item missing on a non-archived session");
  menuItem(sessionMenu, "pin").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(20);
  if (actions.join(",") !== "pin:s1") throw new Error(`pin action: ${actions.join(",")}`);

  sessionMenu = await openSessionMenu("another-running-session");
  menuItem(sessionMenu, "archive").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(20);
  if (actions.join(",") !== "pin:s1,archive:s5") throw new Error(`archive action: ${actions.join(",")}`);

  const archivedToggle = sessionsPane.querySelector(".tbw-archivedToggle");
  if (archivedToggle === null || !archivedToggle.textContent.includes("已归档")) throw new Error("archived toggle missing");
  archivedToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  const archivedMain = [...sessionsPane.querySelectorAll('[role="menuitem"]')].find(
    (row) => row.textContent === "archived-session",
  );
  if (archivedMain === undefined) throw new Error("archived row missing after toggle");
  const archivedRow = archivedMain.closest(".tbw-session");
  const inlineUnarchive = archivedRow.querySelector('.tbw-rowAction[data-action="unarchive"]');
  const inlineDelete = archivedRow.querySelector('.tbw-rowAction[data-action="delete"]');
  if (inlineUnarchive === null || inlineDelete === null) throw new Error("archived inline actions missing");
  if (inlineDelete.className.indexOf("tbw-rowActionDanger") < 0) throw new Error("inline delete is not danger styled");
  if (archivedRow.querySelector('.tbw-rowAction[data-action="pin"]') !== null) throw new Error("archived row should not offer pin");
  if (archivedRow.querySelector(".tbw-rowActionSpacer") !== null) throw new Error("archived row should not keep a pin spacer");

  sessionMenu = await openSessionMenu("archived-session");
  if (menuItem(sessionMenu, "pin") !== null) throw new Error("archived session offers pin");
  if (menuItem(sessionMenu, "unarchive") === null || menuItem(sessionMenu, "delete") === null) {
    throw new Error("archived menu items missing");
  }
  if (menuItem(sessionMenu, "delete").className.indexOf("tbw-ctxItemDanger") < 0) throw new Error("delete item is not danger styled");
  menuItem(sessionMenu, "unarchive").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(20);
  if (actions.join(",") !== "pin:s1,archive:s5,unarchive:s13") throw new Error(`unarchive action: ${actions.join(",")}`);

  // Delete: the inline icon opens the confirmation; cancel does nothing.
  inlineDelete.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  let deleteDialog = window.document.querySelector('[role="alertdialog"]');
  if (deleteDialog === null) throw new Error("delete dialog missing");
  const cancelButton = [...deleteDialog.querySelectorAll("button")].find((button) => button.textContent === "取消");
  if (cancelButton === undefined) throw new Error("cancel button missing");
  cancelButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (window.document.querySelector('[role="alertdialog"]') !== null) throw new Error("dialog did not close on cancel");
  if (deletes.length !== 0) throw new Error(`delete ran after cancel: ${deletes.join(",")}`);

  sessionMenu = await openSessionMenu("archived-session");
  menuItem(sessionMenu, "delete").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  deleteDialog = window.document.querySelector('[role="alertdialog"]');
  if (deleteDialog === null) throw new Error("delete dialog did not reopen");
  const confirmButton = [...deleteDialog.querySelectorAll("button")].find((button) => button.textContent === "永久删除");
  if (confirmButton === undefined) throw new Error("confirm button missing");
  confirmButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(40);
  if (deletes.join(",") !== "s13") throw new Error(`delete: ${deletes.join(",")}`);
  if (window.document.querySelector('[role="alertdialog"]') !== null) throw new Error("dialog stayed open after delete");
  if ([...sessionsPane.querySelectorAll('[role="menuitem"]')].some((row) => row.textContent === "archived-session")) {
    throw new Error("deleted archived row is still visible");
  }

  // Right-click delete also works on a regular (non-archived) conversation.
  sessionMenu = await openSessionMenu("done-session");
  const doneDelete = menuItem(sessionMenu, "delete");
  if (doneDelete === null) throw new Error("delete item missing on a regular session");
  doneDelete.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  deleteDialog = window.document.querySelector('[role="alertdialog"]');
  if (deleteDialog === null) throw new Error("regular delete dialog missing");
  const confirmRegular = [...deleteDialog.querySelectorAll("button")].find((button) => button.textContent === "永久删除");
  if (confirmRegular === undefined) throw new Error("regular confirm button missing");
  confirmRegular.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(40);
  if (deletes.join(",") !== "s13,s1") throw new Error(`regular delete: ${deletes.join(",")}`);
  if ([...sessionsPane.querySelectorAll('[role="menuitem"]')].some((row) => row.textContent === "done-session")) {
    throw new Error("deleted regular row is still visible");
  }

  // Hovering another workspace swaps the pane without navigating.
  workspaceRows[1].dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: window.document.body }));
  await wait(40);
  sessionsPane = window.document.querySelector(".tbw-sub");
  sessionRows = [...sessionsPane.querySelectorAll("[role=menuitem]")];
  if (sessionsPane.style.top === "0px") throw new Error("flyout was not anchored to the hovered row");
  if (sessionRows.length !== 1 || sessionRows[0].textContent !== "pending-session") {
    throw new Error(`unexpected second pane: ${sessionRows.map((row) => row.textContent).join("|")}`);
  }
  if (dots(sessionRows[0]) !== "warning") throw new Error(`session dot: ${dots(sessionRows[0])}`);
  if (calls.length !== 0) throw new Error(`hover navigated: ${calls.join(",")}`);

  // New conversation keeps the flyout open so the provisional "新对话" row is visible.
  if (sessionsPane.querySelector('.tbw-new [data-icon="new-chat"]') === null) throw new Error("new-chat icon missing");
  sessionsPane.querySelector(".tbw-new").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (calls.join(",") !== "new:w2") throw new Error(`new calls: ${calls.join(",")}`);
  if (window.document.querySelector(".tbw-menu") === null) throw new Error("menu closed after new");
  window.document.querySelector(".tbw-menu").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await wait(30);
  if (window.document.querySelector(".tbw-menu") !== null) throw new Error("Escape did not close the menu");

  // Clicking a workspace opens its best conversation: warning first.
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);
  workspaceRows = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")];
  workspaceRows[1].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (calls.join(",") !== "new:w2,open:s3") throw new Error(`warning click: ${calls.join(",")}`);
  if (window.document.querySelector(".tbw-menu") !== null) throw new Error("menu stayed open after warning click");

  // done beats ongoing inside one workspace; blanks never win.
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);
  workspaceRows = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")];
  workspaceRows[0].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (calls.join(",") !== "new:w2,open:s3,open:s1") throw new Error(`done beats ongoing: ${calls.join(",")}`);

  // Equal states pick the newest conversation.
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);
  workspaceRows = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")];
  workspaceRows[3].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (calls.join(",") !== "new:w2,open:s3,open:s1,open:s7") throw new Error(`tie newest: ${calls.join(",")}`);

  // A workspace with only a blank conversation reuses it instead of "opening" it.
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);
  workspaceRows = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")];
  workspaceRows[4].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (calls.join(",") !== "new:w2,open:s3,open:s1,open:s7,new:w5") throw new Error(`blank workspace: ${calls.join(",")}`);

  // Sessions no workspace claims appear under "未分组" and open like the sidebar.
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);
  workspaceRows = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")];
  if (workspaceRows.length !== 6) throw new Error(`expected 6 workspace rows with ungrouped, got ${workspaceRows.length}`);
  if (workspaceRows[5].textContent !== "未分组") throw new Error(`ungrouped row: ${workspaceRows[5].textContent}`);
  if (dots(workspaceRows[5]) !== "done") throw new Error(`ungrouped dot: ${dots(workspaceRows[5])}`);
  workspaceRows[5].dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: window.document.body }));
  await wait(40);
  sessionsPane = window.document.querySelector(".tbw-sub");
  const strayRows = [...sessionsPane.querySelectorAll("[role=menuitem]")];
  if (strayRows.some((row) => row.textContent === "side-subagent")) throw new Error("subagent leaked into ungrouped");
  if (strayRows.map((row) => row.textContent).join("|") !== "stray-done|stray-running") {
    throw new Error(`ungrouped pane: ${strayRows.map((row) => row.textContent).join("|")}`);
  }
  if (sessionsPane.querySelector(".tbw-new") !== null) throw new Error("ungrouped must not offer a new conversation");
  workspaceRows[5].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  if (calls.join(",") !== "new:w2,open:s3,open:s1,open:s7,new:w5,open:s11") throw new Error(`ungrouped click: ${calls.join(",")}`);

  // The chip is a child of the shell's own menubar row, so the row moves it;
  // no measurement is involved.
  hostRight = 156;
  await wait(260);
  if (!menubar.contains(shadow.querySelector(".tbw-root"))) throw new Error("chip left the menubar");

  // Narrow viewport flips the flyout to the left of the menu.
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(50);
  Object.defineProperty(window, "innerWidth", { value: 480, configurable: true });
  window.dispatchEvent(new window.Event("resize"));
  await wait(40);
  menu = window.document.querySelector(".tbw-menu");
  if (menu === null) throw new Error("menu closed during resize");
  const sub = window.document.querySelector(".tbw-sub");
  if (sub === null) throw new Error("flyout missing after resize");
  const menuRect = menu.getBoundingClientRect();
  const expected = Math.max(8, Math.round(menuRect.left - 300 - 2));
  if (sub.style.left !== expected + "px") throw new Error(`flyout should flip left: ${sub.style.left} != ${expected}px`);

  // Right-click a workspace: delete it, optionally purging its conversations.
  let wsRows = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")];
  const w1Row = wsRows.find((row) => row.textContent.includes("working-project"));
  if (w1Row === undefined) throw new Error("working-project row missing");
  w1Row.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 100, clientY: 100 }));
  await wait(30);
  let ctxMenu = window.document.querySelector(".tbw-ctx");
  if (ctxMenu === null) throw new Error("workspace context menu missing");
  const ctxItem = ctxMenu.querySelector(".tbw-ctxItem");
  if (ctxItem === null) throw new Error("workspace context menu item missing");
  ctxItem.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  let wsDialog = window.document.querySelector('[role="alertdialog"]');
  if (wsDialog === null) throw new Error("workspace delete dialog missing");
  let checkbox = wsDialog.querySelector('input[type="checkbox"]');
  if (checkbox === null || checkbox.checked !== false) throw new Error("purge checkbox should default to unchecked");
  const cancelWs = [...wsDialog.querySelectorAll("button")].find((button) => button.textContent === "取消");
  if (cancelWs === undefined) throw new Error("workspace delete cancel missing");
  cancelWs.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(20);
  if (workspaceDeletes.length !== 0) throw new Error("workspace deleted after cancel");

  w1Row.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 100, clientY: 100 }));
  await wait(30);
  window.document.querySelector(".tbw-ctx .tbw-ctxItem").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  wsDialog = window.document.querySelector('[role="alertdialog"]');
  const confirmWs = [...wsDialog.querySelectorAll("button")].find((button) => button.textContent === "删除工作区");
  if (confirmWs === undefined) throw new Error("workspace delete confirm missing");
  confirmWs.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(40);
  if (JSON.stringify(workspaceDeletes) !== JSON.stringify([["w1", false]])) {
    throw new Error(`workspace delete (keep): ${JSON.stringify(workspaceDeletes)}`);
  }
  if (window.document.querySelector('[role="alertdialog"]') !== null) throw new Error("workspace dialog stayed open");

  const w2Row = [...window.document.querySelectorAll(".tbw-menu [role=menuitem]")].find((row) =>
    row.textContent.includes("pending-project"),
  );
  if (w2Row === undefined) throw new Error("pending-project row missing after deleting w1");
  w2Row.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 100, clientY: 100 }));
  await wait(30);
  window.document.querySelector(".tbw-ctx .tbw-ctxItem").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(30);
  wsDialog = window.document.querySelector('[role="alertdialog"]');
  checkbox = wsDialog.querySelector('input[type="checkbox"]');
  checkbox.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(20);
  if (checkbox.checked !== true) throw new Error("purge checkbox did not toggle");
  const confirmWs2 = [...wsDialog.querySelectorAll("button")].find((button) => button.textContent === "删除工作区");
  confirmWs2.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(40);
  if (JSON.stringify(workspaceDeletes) !== JSON.stringify([["w1", false], ["w2", true]])) {
    throw new Error(`workspace delete (purge): ${JSON.stringify(workspaceDeletes)}`);
  }

  // A visible dialog closes the menu; the hidden one above never does.
  const dialog = window.document.createElement("div");
  dialog.id = "visible-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  window.document.body.append(dialog);
  await wait(40);
  if (window.document.querySelector(".tbw-menu") !== null) throw new Error("visible dialog did not close the menu");
  dialog.remove();

  // Archived-only ungrouped sessions still keep the "未分组" bucket visible.
  root.unmount();
  await wait(40);
  const container2 = window.document.createElement("div");
  window.document.body.append(container2);
  const root2 = createRoot(container2);
  const archivedOnlyWorkspaces = { phase: "ready", archivedSessionIds: ["session-only-archived"], pinnedSessionIds: [], items: [] };
  const archivedOnlySessions = {
    ids: ["session-only-archived"],
    byId: { "session-only-archived": { id: "session-only-archived", title: "archived-only", updatedAt: 100, retainedBy: {} } },
  };
  root2.render(
    React.createElement(component, {
      useWorkspaces: (selector) => selector(archivedOnlyWorkspaces),
      useSessions: (selector) => selector(archivedOnlySessions),
      useSessionStatus: (selector) => selector(new Map()),
      openSession: async () => {},
      newSession: async () => {},
      useSessionAccess: () => true,
      deleteSession: async () => ({}),
      deleteWorkspace: async () => ({}),
      ...sessionActions,
      t,
    }),
  );
  await wait(90);
  const chip2 = shadow.querySelector(".tbw-button");
  if (chip2 === null) throw new Error("second chip missing");
  chip2.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await wait(40);
  const ungroupedRows2 = [...window.document.querySelectorAll('.tbw-menu [role="menuitem"]')].filter(
    (row) => row.textContent === "未分组",
  );
  if (ungroupedRows2.length !== 1) throw new Error("archived-only ungrouped bucket missing");
  ungroupedRows2[0].dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: window.document.body }));
  await wait(40);
  const sub2 = window.document.querySelector(".tbw-sub");
  if (sub2 === null) throw new Error("archived-only flyout missing");
  const toggle2 = sub2.querySelector(".tbw-archivedToggle");
  if (toggle2 === null || !toggle2.textContent.includes("已归档")) throw new Error("archived-only toggle missing");

  console.log("chip label:", chip.textContent, "dot:", dots(chip));
  console.log("workspace dots:", rowStates.join(","));
  console.log("calls:", calls.join(","));
  console.log("chip inside shadow menubar:", menubar.contains(shadow.querySelector(".tbw-root")));
  console.log("all DOM assertions passed");
  process.exit(0);
})().catch((error) => {
  console.error("FAILED:", error.stack);
  process.exit(1);
});
