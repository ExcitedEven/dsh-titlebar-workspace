/**
 * TypeScript source for the client bundle.
 *
 * The DSH client module loader executes this file as a script: it calls
 * `window.__ModuleLoader__.load` and hands over a factory. React, react-dom and
 * the shared UI primitives are resolved through that factory's `require` at
 * runtime.
 */

type Require = (id: string) => unknown;
type Translate = (key: string, params?: Record<string, unknown>) => string;

type SessionState = "warning" | "done" | "ongoing" | "idle";

interface SessionSummary {
  id: string;
  title?: string;
  origin?: string;
  blank?: boolean;
  archived?: boolean;
  updatedAt?: number;
  retainedBy?: { mainView?: number };
}

interface WorkspaceItem {
  workspaceId: string;
  title?: string;
  path?: string;
  cwd?: string;
  sessionIds?: string[];
}

interface SessionStatusFact {
  running?: boolean;
  pendingInteraction?: { kind: string } | null;
  completionUnread?: boolean;
}

type StatusLookup =
  | Map<string, SessionStatusFact>
  | Record<string, SessionStatusFact>
  | undefined;

type SelectorHook<T> = <R>(selector: (value: T) => R) => R;

interface WorkspaceSnapshot {
  items?: WorkspaceItem[];
  archivedSessionIds?: string[];
  pinnedSessionIds?: string[];
}

interface SessionSnapshot {
  byId?: Record<string, SessionSummary>;
  ids?: string[];
}

interface Primitives {
  IconNewChatOutlineRegular?: React.ComponentType<{ size?: number }>;
  IconPinOutlineRegular?: React.ComponentType<{ size?: number }>;
  IconPinFillRegular?: React.ComponentType<{ size?: number }>;
  IconArchiveOutlineRegular?: React.ComponentType<{ size?: number }>;
  IconUnarchiveOutlineRegular?: React.ComponentType<{ size?: number }>;
  IconTrashOutlineRegular?: React.ComponentType<{ size?: number }>;
  StateDot: React.ComponentType<{ state: SessionState; size?: number }>;
}

interface SessionActions {
  pinSession: (sessionId: string) => Promise<unknown>;
  unpinSession: (sessionId: string) => Promise<unknown>;
  archiveSession: (sessionId: string) => Promise<unknown>;
  unarchiveSession: (sessionId: string) => Promise<unknown>;
}

interface ChipProps extends SessionActions {
  useWorkspaces: SelectorHook<WorkspaceSnapshot>;
  useSessions: SelectorHook<SessionSnapshot>;
  useSessionStatus: SelectorHook<StatusLookup>;
  useSessionAccess?: (sessionId: string, action: string) => boolean;
  openSession: (sessionId: string) => void;
  newSession: (workspaceId: string) => void;
  deleteSession: (sessionId: string) => Promise<unknown>;
  deleteWorkspace: (workspaceId: string, deleteSessions: boolean) => Promise<unknown>;
  t: Translate;
}

interface SlotDeclaration {
  name: string;
  id: string;
  order: number;
  locale: string;
  inject: () => SessionActions & {
    openSession: (sessionId: string) => void;
    newSession: (workspaceId: string) => void;
    deleteSession: (sessionId: string) => Promise<unknown>;
    deleteWorkspace: (workspaceId: string, deleteSessions: boolean) => Promise<unknown>;
  };
}

interface ClientContext {
  effect(effect: () => (() => void) | void, label: string): void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(slot: string, callback: () => unknown): void;
    register(declaration: SlotDeclaration, component: (props: ChipProps) => unknown): () => void;
  };
  uiWorkspace: {
    openSession(sessionId: string): void;
    startSession(workspaceId: string): void;
  };
  workspaces: {
    pinSession(sessionId: string): Promise<unknown>;
    unpinSession(sessionId: string): Promise<unknown>;
    archiveSession(sessionId: string, options?: { stopActivity?: boolean }): Promise<unknown>;
    unarchiveSession(sessionId: string): Promise<unknown>;
  };
}

/** The Desktop preload exposes this loader before any client bundle runs. */
interface Window {
  __ModuleLoader__?: {
    load(definition: { id: string; factory: (require: Require) => unknown }): void;
  };
}

const loader = window.__ModuleLoader__;
if (loader === undefined) {
  throw new Error("dsh-titlebar-workspace: client module loader unavailable");
}

loader.load({
  id: "dsh-titlebar-workspace",
  factory: (require: Require) => {
    var module = { exports: {} as Record<string, unknown> };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react") as typeof import("react");
    const reactDom = require("react-dom") as typeof import("react-dom");
    const h = React.createElement;
    const primitives = require("@deepseek-ai/dsh-client-ui-primitives") as Primitives;
    const IconNewChatRegular = primitives.IconNewChatOutlineRegular;
    const IconPinOutline = primitives.IconPinOutlineRegular;
    const IconPinFill = primitives.IconPinFillRegular;
    const IconArchiveOutline = primitives.IconArchiveOutlineRegular;
    const IconUnarchiveOutline = primitives.IconUnarchiveOutlineRegular;
    const IconTrashOutline = primitives.IconTrashOutlineRegular;
    const StateDot = primitives.StateDot;

    const NS = "titlebar-workspace";
    const DELETE_API = "/dsh-titlebar-workspace/delete-session";
    const DELETE_WORKSPACE_API = "/dsh-titlebar-workspace/delete-workspace";
    const SLOT = "shell.overlay";
    const CELL_ID = "titlebar-workspace";
    const CSS_ID = "dsh-titlebar-workspace";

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
      "menu.deleteTitle": "删除会话？",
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
    const en = {
      "chip.aria": "Current workspace: {name}. Open the workspace menu",
      "chip.choose": "Choose workspace",
      "chip.untitled": "Untitled workspace",
      "menu.workspaces": "Workspaces",
      "menu.sessions": "Conversations",
      "menu.new": "New conversation",
      "menu.empty": "No workspaces yet",
      "menu.emptySessions": "No conversations yet",
      "menu.ungrouped": "Ungrouped",
      "menu.archived": "Archived",
      "menu.hideArchived": "Hide archived",
      "action.pin": "Pin",
      "action.unpin": "Unpin",
      "action.archive": "Archive",
      "action.unarchive": "Unarchive",
      "action.delete": "Delete",
      "menu.deleteTitle": "Delete conversation?",
      "menu.deleteDesc": "The session log for \"{name}\" will be permanently deleted. This cannot be undone.",
      "menu.deleteConfirm": "Delete permanently",
      "menu.deleteCancel": "Cancel",
      "menu.deleteWorkspace": "Delete workspace…",
      "menu.deleteWorkspaceTitle": "Delete workspace?",
      "menu.deleteWorkspaceDesc": "Remove “{name}” from the workspace list; the folder is not touched.",
      "menu.deleteWorkspaceSessions": "Also permanently delete the {count} conversation(s) in this workspace",
      "menu.deleteWorkspaceHintKeep": "Its conversations stay and appear under “Ungrouped”.",
      "menu.deleteWorkspaceHintDelete": "The conversations in this workspace are permanently deleted and cannot be recovered.",
      "menu.deleteWorkspaceConfirm": "Delete workspace",
      "menu.current": "Current workspace",
      "session.new": "New conversation",
      "session.untitled": "Untitled conversation",
      "status.warning": "Waiting for you",
      "status.ongoing": "Running",
      "status.done": "Just finished",
    };

    // Metrics mirror the Desktop titlebar controls: 28px buttons, 10px side
    // padding, 6px radius, 14px label text, inside a 40px titlebar strip.
    // Keeping the same numbers is what makes the chip sit in the titlebar row.
    const CSS = [
      ".tbw-root{margin-left:4px;-webkit-app-region:no-drag;align-items:center;display:flex;pointer-events:none}",
      ".tbw-button{pointer-events:auto;border:0;border-radius:6px;background:0 0;height:28px;max-width:260px;padding:0 10px;color:var(--dsw-alias-label-secondary);font-family:var(--dsw-font-family);font-size:14px;line-height:20px;cursor:default;align-items:center;gap:6px;display:inline-flex}",
      ".tbw-button:hover,.tbw-button[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
      ".tbw-button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
      ".tbw-dot{flex:none;justify-content:center;align-items:center;width:10px;display:inline-flex}",
      ".tbw-name{white-space:nowrap;text-overflow:ellipsis;min-width:0;max-width:200px;overflow:hidden}",
      ".tbw-menu{position:fixed;top:calc(var(--dsh-windows-titlebar-height,40px) - 4px);z-index:1200;width:216px;max-height:min(60vh,420px);overflow-y:auto;background:var(--dsw-specific-input-major);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);box-shadow:var(--dsw-elevation-prominent);padding:4px;pointer-events:auto;-webkit-app-region:no-drag;display:flex;flex-direction:column}",
      ".tbw-menu:focus{outline:none}",
      ".tbw-sub{position:fixed;z-index:1201;width:300px;max-height:min(60vh,420px);overflow-y:auto;background:var(--dsw-specific-input-major);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);box-shadow:var(--dsw-elevation-prominent);padding:4px;pointer-events:auto;-webkit-app-region:no-drag;display:flex;flex-direction:column}",
      ".tbw-sub:focus{outline:none}",
      ".tbw-subHead{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:18px;padding:6px 8px 4px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;flex:none}",
      ".tbw-menuLabel{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;padding:6px 8px 4px}",
      ".tbw-item{border:0;border-radius:var(--dsw-radius-sm);background:0 0;width:100%;height:32px;padding:0 8px;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);font-size:14px;line-height:20px;text-align:left;cursor:pointer;align-items:center;gap:8px;display:flex}",
      ".tbw-item:hover,.tbw-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}",
      ".tbw-item[aria-current=true],.tbw-item[data-active=true]{background:var(--dsw-alias-interactive-bg-hover)}",
      ".tbw-item[aria-current=true]{color:var(--dsw-alias-state-business-primary)}",
      ".tbw-itemName{white-space:nowrap;text-overflow:ellipsis;min-width:0;flex:1;overflow:hidden}",
      ".tbw-check{flex:none;color:currentColor;display:inline-flex}",
      ".tbw-new{border:0;border-radius:var(--dsw-radius-sm);background:0 0;width:100%;height:32px;padding:0 8px;color:var(--dsw-alias-label-secondary);font-family:var(--dsw-font-family);font-size:14px;line-height:20px;text-align:left;cursor:pointer;align-items:center;gap:8px;display:flex;flex:none}",
      ".tbw-new:hover,.tbw-new:focus-visible{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);outline:none}",
      ".tbw-session{display:flex;align-items:center;gap:2px}",
      ".tbw-session .tbw-item{flex:1;min-width:0}",
      ".tbw-rowAction{flex:none;border:0;border-radius:var(--dsw-radius-sm);background:0 0;width:24px;height:24px;padding:0;color:var(--dsw-alias-label-tertiary);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;opacity:0}",
      ".tbw-session:hover .tbw-rowAction,.tbw-session:focus-within .tbw-rowAction{opacity:1}",
      ".tbw-rowAction:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
      ".tbw-rowAction:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px;opacity:1}",
      ".tbw-rowActionDanger{color:var(--dsw-alias-state-error-primary)}",
      ".tbw-rowActionDanger:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-error-primary)}",
      ".tbw-rowActionSpacer{flex:none;width:24px;height:24px;visibility:hidden}",
      ".tbw-item[data-archived=true]{opacity:.55}",
      ".tbw-archivedToggle{border:0;border-radius:var(--dsw-radius-sm);background:0 0;width:100%;height:28px;padding:0 8px;color:var(--dsw-alias-label-tertiary);font-family:var(--dsw-font-family);font-size:12px;text-align:left;cursor:pointer;flex:none}",
      ".tbw-archivedToggle:hover{background:var(--dsw-alias-interactive-bg-hover)}",
      ".tbw-dialogBackdrop{position:fixed;inset:0;z-index:1300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45);pointer-events:auto;-webkit-app-region:no-drag}",
      ".tbw-dialog{width:min(360px,calc(100vw - 32px));background:var(--dsw-specific-input-major);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);box-shadow:var(--dsw-elevation-prominent);padding:16px;display:flex;flex-direction:column;gap:10px;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family)}",
      ".tbw-dialogTitle{margin:0;font-size:15px;line-height:22px;font-weight:600}",
      ".tbw-dialogDesc{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}",
      ".tbw-dialogError{font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}",
      ".tbw-dialogActions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}",
      ".tbw-dialogButton{border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:0 0;height:30px;padding:0 14px;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);font-size:13px;cursor:pointer}",
      ".tbw-dialogButton:hover{background:var(--dsw-alias-interactive-bg-hover)}",
      ".tbw-dialogButton:disabled{opacity:.55;cursor:default}",
      ".tbw-dialogButtonDanger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}",
      ".tbw-dialogButtonDanger:hover{background:var(--dsw-alias-interactive-bg-hover)}",
      ".tbw-ctx{position:fixed;z-index:1250;min-width:168px;background:var(--dsw-specific-input-major);border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);box-shadow:var(--dsw-elevation-prominent);padding:4px;pointer-events:auto;-webkit-app-region:no-drag;display:flex;flex-direction:column}",
      ".tbw-ctxItem{border:0;border-radius:var(--dsw-radius-sm);background:0 0;height:32px;padding:0 10px;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);font-size:13px;text-align:left;cursor:pointer;display:flex;align-items:center;gap:8px}",
      ".tbw-ctxItemDanger{color:var(--dsw-alias-state-error-primary)}",
      ".tbw-ctxItem:hover,.tbw-ctxItem:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}",
      ".tbw-checkRow{display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);cursor:pointer}",
      ".tbw-checkRow input{margin:2px 0 0}",
      ".tbw-dialogHint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}",
      ".tbw-plus{flex:none;justify-content:center;align-items:center;width:16px;height:16px;color:currentColor;display:inline-flex}",
      ".tbw-empty{color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:20px;padding:8px}",
      ".tbw-error{pointer-events:auto;color:var(--dsw-alias-state-error-primary);font-size:13px;padding-left:4px}",
      ".tbw-spinner{flex:none;display:inline-flex;animation:tbw-spin .8s linear infinite}",
      "@keyframes tbw-spin{to{transform:rotate(360deg)}}",
    ].join("");

    function ensureStyles() {
      if (document.querySelector('style[data-plugin-css="' + CSS_ID + '"]') !== null) return;
      const style = document.createElement("style");
      style.setAttribute("data-plugin-css", CSS_ID);
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    /** Only a rendered, exposed dialog counts as an open modal. */
    function hasVisibleModal() {
      try {
        for (const element of document.querySelectorAll('[role="dialog"][aria-modal="true"]')) {
          if (element.getAttribute("aria-hidden") === "true") continue;
          if (element.hasAttribute("hidden")) continue;
          if (element.getClientRects().length === 0) continue;
          return true;
        }
        return false;
      } catch {
        return false;
      }
    }

    function workspaceTitle(item: WorkspaceItem, t: Translate): string {
      if (typeof item.title === "string" && item.title !== "") return item.title;
      if (typeof item.path === "string" && item.path !== "") {
        const parts = item.path.replace(/[\\/]+$/, "").split(/[\\/]/);
        if (parts.length > 0 && parts[parts.length - 1] !== "") return parts[parts.length - 1];
      }
      return t("chip.untitled");
    }

    function workspacePath(item: WorkspaceItem): string | undefined {
      if (typeof item.path === "string" && item.path !== "") return item.path;
      return typeof item.cwd === "string" && item.cwd !== "" ? item.cwd : undefined;
    }

    function lookup(statuses: StatusLookup, sessionId: string): SessionStatusFact | undefined {
      if (statuses === undefined || statuses === null) return undefined;
      return statuses instanceof Map ? statuses.get(sessionId) : statuses[sessionId];
    }

    /** One conversation's dot, using the sidebar's status priority. */
    function sessionState(status: SessionStatusFact | undefined | null): SessionState {
      if (status === undefined || status === null) return "idle";
      if (status.pendingInteraction !== undefined && status.pendingInteraction !== null) return "warning";
      if (status.running === true) return "ongoing";
      if (status.completionUnread === true) return "done";
      return "idle";
    }

    /** The product's attention order: waiting first, then unread, then live work. */
    const STATE_RANK: Record<SessionState, number> = { warning: 3, done: 2, ongoing: 1, idle: 0 };

    function rankOf(state: SessionState): number {
      return STATE_RANK[state] ?? 0;
    }

    function isBlank(session: SessionSummary | undefined): boolean {
      return session !== undefined && session.blank === true;
    }

    /** Aggregate the members of one workspace for its row in the left column. */
    function workspaceState(
      item: WorkspaceItem,
      statuses: StatusLookup,
      sessions?: Record<string, SessionSummary>,
      archived?: Set<string>,
    ): SessionState {
      let best: SessionState = "idle";
      for (const sessionId of Array.isArray(item.sessionIds) ? item.sessionIds : []) {
        if (archived !== undefined && archived.has(sessionId)) continue;
        if (sessions !== undefined && sessions[sessionId]?.archived === true) continue;
        if (sessions !== undefined && sessions[sessionId]?.origin === "subagent") continue;
        // The sidebar never lets a blank placeholder carry a status.
        if (isBlank(sessions === undefined ? undefined : sessions[sessionId])) continue;
        const state = sessionState(lookup(statuses, sessionId));
        if (rankOf(state) > rankOf(best)) best = state;
      }
      return best;
    }

    /** Highest-priority workspace across the roster, used by the chip outside the menu. */
    function globalState(
      workspaces: WorkspaceItem[],
      statuses: StatusLookup,
      sessions?: Record<string, SessionSummary>,
      archived?: Set<string>,
    ): { state: SessionState; workspace?: WorkspaceItem } {
      let best: { state: SessionState; workspace?: WorkspaceItem } = { state: "idle" };
      for (const workspace of workspaces) {
        const state = workspaceState(workspace, statuses, sessions, archived);
        if (rankOf(state) > rankOf(best.state)) best = { state, workspace };
      }
      return best;
    }

    /**
     * The conversation a workspace click should open: highest state first
     * (warning > done > ongoing > idle), newest first among equal states.
     */
    function bestSession(
      item: WorkspaceItem,
      sessions: Record<string, SessionSummary>,
      statuses: StatusLookup,
      archived?: Set<string>,
    ): SessionSummary | undefined {
      let best;
      let bestRank = -1;
      for (const sessionId of Array.isArray(item.sessionIds) ? item.sessionIds : []) {
        if (archived !== undefined && archived.has(sessionId)) continue;
        const session = sessions[sessionId];
        if (session === undefined || session.archived === true || session.blank === true) continue;
        if (session.origin === "subagent") continue;
        const rank = rankOf(sessionState(lookup(statuses, sessionId)));
        if (rank > bestRank || (rank === bestRank && (session.updatedAt ?? 0) > (best === undefined ? -1 : best.updatedAt ?? 0))) {
          best = session;
          bestRank = rank;
        }
      }
      return best;
    }

    /**
     * Conversations shown in the flyout. Mirrors the sidebar: every ordinary
     * session, plus the current blank one as the provisional New Conversation
     * row (always first); other blanks stay hidden.
     */
    function visibleSessions(
      item: WorkspaceItem,
      sessions: Record<string, SessionSummary>,
      currentSessionId: string | null,
      pinned: Set<string>,
      archived: Set<string>,
    ): SessionSummary[] {
      const members: SessionSummary[] = [];
      for (const id of Array.isArray(item.sessionIds) ? item.sessionIds : []) {
        const session = sessions[id];
        if (session === undefined) continue;
        if (session.origin === "subagent") continue;
        if (archived.has(session.id) || session.archived === true) continue;
        if (session.blank === true && session.id !== currentSessionId) continue;
        members.push(session);
      }
      // Matches the sidebar's sectionMembers(): the current New Session row,
      // then pinned rows, then the rest — each keeping the workspace's order.
      const placeholders = members.filter((session) => session.blank === true);
      const pinnedRows = members.filter((session) => session.blank !== true && pinned.has(session.id));
      const rest = members.filter((session) => session.blank !== true && !pinned.has(session.id));
      return [...placeholders, ...pinnedRows, ...rest];
    }

    /**
     * The chip lives in the preload's shadow root, which does not carry the app
     * stylesheet: the primitives' class-based StateDot would lose its colour and
     * animation there. Draw the same indicator inline (CSS variables still
     * inherit through the shadow boundary).
     */
    function ChipStatus({ state, size }: { state: SessionState; size: number }) {
      if (state === "ongoing") {
        return h(
          "span",
          {
            className: "tbw-spinner",
            "data-state-dot": state,
            "aria-hidden": true,
            style: {
              color: "var(--dsw-alias-label-tertiary, #9aa0a6)",
              width: size + "px",
              height: size + "px",
            },
          },
          h(
            "svg",
            { width: size, height: size, viewBox: "0 0 24 24" },
            h("circle", { cx: 12, cy: 12, r: 9.5, fill: "none", stroke: "currentColor", strokeWidth: 2, opacity: 0.25 }),
            h("path", { d: "M12 2.5a9.5 9.5 0 0 1 0 19", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeDasharray: "12 150" }),
          ),
        );
      }
      const color = state === "warning"
        ? "var(--dsw-alias-state-warn-primary, #f5c518)"
        : state === "done"
          ? "var(--dsw-alias-state-success-primary, #3ecf8e)"
          : "var(--dsw-alias-state-idle-primary, #8b9095)";
      return h("span", {
        "data-state-dot": state,
        "aria-hidden": true,
        style: { display: "inline-block", width: size + "px", height: size + "px", borderRadius: "50%", background: color },
      });
    }

    /** The spinner ring reads better at the cell's full width than a tiny dot size. */
    function dotSize(state: SessionState): number {
      return state === "ongoing" ? 10 : 8;
    }

    const UNGROUPED = "";

    /**
     * The sidebar's "Ungrouped" bucket: sessions no workspace claims (for
     * example after a workspace is removed). Blank placeholders are dropped
     * except for the current one, matching visibleSessions().
     */
    function ungroupedItem(
      workspaces: WorkspaceItem[],
      sessionIds: string[],
      sessions: Record<string, SessionSummary>,
      currentSessionId: string | null,
      t: Translate,
    ): WorkspaceItem | undefined {
      const grouped = new Set<string>();
      for (const workspace of workspaces) {
        for (const id of Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []) grouped.add(id);
      }
      const stray: SessionSummary[] = [];
      for (const id of sessionIds) {
        const session = sessions[id];
        if (session === undefined) continue;
        if (session.origin === "subagent") continue;
        if (grouped.has(id)) continue;
        if (session.blank === true && session.id !== currentSessionId) continue;
        stray.push(session);
      }
      // The sidebar's orderByRecency(): newest first, id as the tie-break.
      stray.sort((a, b) => {
        const aRank = a.updatedAt ?? 0;
        const bRank = b.updatedAt ?? 0;
        if (aRank !== bRank) return bRank - aRank;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
      if (stray.length === 0) return undefined;
      return { workspaceId: UNGROUPED, title: t("menu.ungrouped"), sessionIds: stray.map((session) => session.id) };
    }

    function statusLabel(state: SessionState, t: Translate): string {
      if (state === "warning") return t("status.warning");
      if (state === "ongoing") return t("status.ongoing");
      if (state === "done") return t("status.done");
      return "";
    }

    function sessionTitle(session: SessionSummary, t: Translate): string {
      if (session.blank === true) return t("session.new");
      if (typeof session.title === "string" && session.title !== "") return session.title;
      return t("session.untitled");
    }

    function iconNode(component: React.ComponentType<{ size?: number }> | undefined, size: number): React.ReactNode {
      return component === undefined ? null : h(component, { size });
    }

    interface SessionRowProps {
      session: SessionSummary;
      state: SessionState;
      current: boolean;
      pinned: boolean;
      archived: boolean;
      useSessionAccess?: (sessionId: string, action: string) => boolean;
      onOpen: () => void;
      onPin: () => void;
      onArchive: () => void;
      onUnarchive: () => void;
      onDelete?: () => void;
      onContextMenu: (event: React.MouseEvent<HTMLElement>) => void;
      t: Translate;
    }

    /** One conversation row: open on click, inline hover actions plus a right-click menu. */
    function SessionRow({
      session,
      state,
      current,
      pinned,
      archived,
      useSessionAccess,
      onOpen,
      onPin,
      onArchive,
      onUnarchive,
      onDelete,
      onContextMenu,
      t,
    }: SessionRowProps) {
      const access = useSessionAccess ?? (() => true);
      const canPin = !archived && access(session.id, pinned ? "workspace/unpinSession" : "workspace/pinSession");
      const canArchive = access(session.id, archived ? "workspace/unarchiveSession" : "workspace/archiveSession");
      const spacer = () => h("span", { className: "tbw-rowActionSpacer", "aria-hidden": true });
      return h(
        "div",
        { className: "tbw-session", "data-archived": archived || undefined, onContextMenu },
        h(
          "button",
          {
            type: "button",
            role: "menuitem",
            className: "tbw-item",
            "data-archived": archived || undefined,
            "aria-current": current ? "true" : undefined,
            title: [sessionTitle(session, t), statusLabel(state, t)].filter(Boolean).join("\n"),
            onClick: onOpen,
          },
          state !== "idle"
            ? h("span", { className: "tbw-dot", "aria-hidden": true }, h(StateDot, { state, size: dotSize(state) }))
            : h("span", { className: "tbw-dot", "aria-hidden": true }),
          h("span", { className: "tbw-itemName" }, sessionTitle(session, t)),
        ),
        canArchive
          ? h(
              "button",
              {
                type: "button",
                className: "tbw-rowAction",
                "data-action": archived ? "unarchive" : "archive",
                "aria-label": t(archived ? "action.unarchive" : "action.archive"),
                title: t(archived ? "action.unarchive" : "action.archive"),
                onClick: archived ? onUnarchive : onArchive,
              },
              iconNode(archived ? IconUnarchiveOutline : IconArchiveOutline, 14),
            )
          : spacer(),
        archived && onDelete !== undefined
          ? h(
              "button",
              {
                type: "button",
                className: "tbw-rowAction tbw-rowActionDanger",
                "data-action": "delete",
                "aria-label": t("action.delete"),
                title: t("action.delete"),
                onClick: onDelete,
              },
              iconNode(IconTrashOutline, 14),
            )
          : null,
        canPin
          ? h(
              "button",
              {
                type: "button",
                className: "tbw-rowAction",
                "data-action": "pin",
                "aria-label": t(pinned ? "action.unpin" : "action.pin"),
                title: t(pinned ? "action.unpin" : "action.pin"),
                onClick: onPin,
              },
              iconNode(pinned ? IconPinFill : IconPinOutline, 14),
            )
          : archived && onDelete !== undefined
            ? null
            : spacer(),
      );
    }

    interface SessionContextMenuProps {
      session: SessionSummary;
      pinned: boolean;
      archived: boolean;
      useSessionAccess?: (sessionId: string, action: string) => boolean;
      x: number;
      y: number;
      menuRef: { current: HTMLDivElement | null };
      onPin: () => void;
      onArchive: () => void;
      onUnarchive: () => void;
      onDelete: () => void;
      t: Translate;
    }

    /** Right-click menu for one conversation row. */
    function SessionContextMenu({
      session,
      pinned,
      archived,
      useSessionAccess,
      x,
      y,
      menuRef,
      onPin,
      onArchive,
      onUnarchive,
      onDelete,
      t,
    }: SessionContextMenuProps) {
      const access = useSessionAccess ?? (() => true);
      const canPin = !archived && access(session.id, pinned ? "workspace/unpinSession" : "workspace/pinSession");
      const canArchive = access(session.id, archived ? "workspace/unarchiveSession" : "workspace/archiveSession");
      const item = (label: string, icon: React.ReactNode, onClick: () => void, danger: boolean, action: string) =>
        h(
          "button",
          {
            key: action,
            type: "button",
            role: "menuitem",
            className: danger ? "tbw-ctxItem tbw-ctxItemDanger" : "tbw-ctxItem",
            "data-action": action,
            onClick,
          },
          icon,
          h("span", null, label),
        );
      return reactDom.createPortal(
        h(
          "div",
          {
            className: "tbw-ctx",
            role: "menu",
            ref: menuRef,
            style: {
              left: Math.max(8, Math.min(x, window.innerWidth - 176)) + "px",
              top: Math.max(8, Math.min(y, window.innerHeight - 120)) + "px",
            },
          },
          canPin
            ? item(
                t(pinned ? "action.unpin" : "action.pin"),
                iconNode(pinned ? IconPinFill : IconPinOutline, 14),
                onPin,
                false,
                "pin",
              )
            : null,
          canArchive
            ? item(
                t(archived ? "action.unarchive" : "action.archive"),
                iconNode(archived ? IconUnarchiveOutline : IconArchiveOutline, 14),
                archived ? onUnarchive : onArchive,
                false,
                archived ? "unarchive" : "archive",
              )
            : null,
          item(t("action.delete"), iconNode(IconTrashOutline, 14), onDelete, true, "delete"),
        ),
        document.body,
      );
    }

    interface DeleteDialogProps {
      session: SessionSummary;
      t: Translate;
      deleting: boolean;
      error: string | null;
      dialogRef: { current: HTMLDivElement | null };
      onCancel: () => void;
      onConfirm: () => void;
    }

    /** Second-step confirmation for the destructive delete action. */
    function DeleteDialog({ session, t, deleting, error, dialogRef, onCancel, onConfirm }: DeleteDialogProps) {
      const cancelRef = React.useRef<HTMLButtonElement>(null);
      React.useEffect(() => {
        cancelRef.current?.focus();
      }, []);
      React.useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
          if (event.key !== "Escape" || deleting) return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        };
        document.addEventListener("keydown", onKey, true);
        return () => document.removeEventListener("keydown", onKey, true);
      }, [deleting, onCancel]);
      return reactDom.createPortal(
        h(
          "div",
          {
            className: "tbw-dialogBackdrop",
            onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
              if (event.target === event.currentTarget && !deleting) onCancel();
            },
          },
          h(
            "div",
            {
              className: "tbw-dialog",
              role: "alertdialog",
              "aria-modal": "true",
              "aria-label": t("menu.deleteTitle"),
              ref: dialogRef,
            },
            h("h3", { className: "tbw-dialogTitle" }, t("menu.deleteTitle")),
            h("p", { className: "tbw-dialogDesc" }, t("menu.deleteDesc", { name: sessionTitle(session, t) })),
            error === null ? null : h("div", { className: "tbw-dialogError", role: "alert" }, error),
            h(
              "div",
              { className: "tbw-dialogActions" },
              h(
                "button",
                { type: "button", className: "tbw-dialogButton", ref: cancelRef, disabled: deleting, onClick: onCancel },
                t("menu.deleteCancel"),
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "tbw-dialogButton tbw-dialogButtonDanger",
                  disabled: deleting,
                  onClick: onConfirm,
                },
                t("menu.deleteConfirm"),
              ),
            ),
          ),
        ),
        document.body,
      );
    }

    interface DeleteWorkspaceDialogProps {
      workspace: WorkspaceItem;
      sessionCount: number;
      checked: boolean;
      onToggle: (checked: boolean) => void;
      t: Translate;
      deleting: boolean;
      error: string | null;
      dialogRef: { current: HTMLDivElement | null };
      onCancel: () => void;
      onConfirm: () => void;
    }

    /** Confirmation for removing a workspace, optionally deleting its conversations. */
    function DeleteWorkspaceDialog({
      workspace,
      sessionCount,
      checked,
      onToggle,
      t,
      deleting,
      error,
      dialogRef,
      onCancel,
      onConfirm,
    }: DeleteWorkspaceDialogProps) {
      const cancelRef = React.useRef<HTMLButtonElement>(null);
      React.useEffect(() => {
        cancelRef.current?.focus();
      }, []);
      React.useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
          if (event.key !== "Escape" || deleting) return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        };
        document.addEventListener("keydown", onKey, true);
        return () => document.removeEventListener("keydown", onKey, true);
      }, [deleting, onCancel]);
      return reactDom.createPortal(
        h(
          "div",
          {
            className: "tbw-dialogBackdrop",
            onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
              if (event.target === event.currentTarget && !deleting) onCancel();
            },
          },
          h(
            "div",
            {
              className: "tbw-dialog",
              role: "alertdialog",
              "aria-modal": "true",
              "aria-label": t("menu.deleteWorkspaceTitle"),
              ref: dialogRef,
            },
            h("h3", { className: "tbw-dialogTitle" }, t("menu.deleteWorkspaceTitle")),
            h("p", { className: "tbw-dialogDesc" }, t("menu.deleteWorkspaceDesc", { name: workspaceTitle(workspace, t) })),
            h(
              "label",
              { className: "tbw-checkRow" },
              h("input", {
                type: "checkbox",
                checked,
                disabled: deleting,
                onChange: (event: React.ChangeEvent<HTMLInputElement>) => onToggle(event.target.checked),
              }),
              h("span", null, t("menu.deleteWorkspaceSessions", { count: sessionCount })),
            ),
            h(
              "div",
              { className: "tbw-dialogHint" },
              checked ? t("menu.deleteWorkspaceHintDelete") : t("menu.deleteWorkspaceHintKeep"),
            ),
            error === null ? null : h("div", { className: "tbw-dialogError", role: "alert" }, error),
            h(
              "div",
              { className: "tbw-dialogActions" },
              h(
                "button",
                { type: "button", className: "tbw-dialogButton", ref: cancelRef, disabled: deleting, onClick: onCancel },
                t("menu.deleteCancel"),
              ),
              h(
                "button",
                { type: "button", className: "tbw-dialogButton tbw-dialogButtonDanger", disabled: deleting, onClick: onConfirm },
                t("menu.deleteWorkspaceConfirm"),
              ),
            ),
          ),
        ),
        document.body,
      );
    }

    /** The preload's titlebar menubar lives inside an open shadow root. */
    function titlebarBar(): HTMLElement | null {
      const host = document.querySelector<HTMLElement>("[data-windows-menu]");
      const bar = host?.shadowRoot?.querySelector<HTMLElement>('[role="menubar"]') ?? null;
      return bar !== null && bar.isConnected ? bar : null;
    }

    function isShadowRoot(node: Node): node is ShadowRoot {
      return node.nodeType === 11 && "host" in node;
    }

    function ensureShadowStyles(root: ShadowRoot): void {
      const existing = root.querySelector<HTMLStyleElement>("style[data-tbw-shadow]");
      if (existing !== null) {
        if (existing.textContent !== CSS) existing.textContent = CSS;
        return;
      }
      const style = document.createElement("style");
      style.setAttribute("data-tbw-shadow", "");
      style.textContent = CSS;
      root.appendChild(style);
    }

    /**
     * Mount the chip as a real child of the titlebar menubar.
     *
     * The shell's own flex row moves when the sidebar collapses, so the chip
     * follows without measuring anything: React renders into a host element that
     * lives inside the preload's shadow root. Retry until the menubar exists;
     * the preload creates it after the page starts.
     */
    function useChipHost(): HTMLElement | null {
      const [host, setHost] = React.useState<HTMLElement | null>(null);
      React.useEffect(() => {
        if (!document.documentElement.hasAttribute("data-windows-titlebar")) return undefined;
        let element: HTMLElement | null = null;
        let timer = 0;
        let observer: MutationObserver | null = null;
        const startedAt = Date.now();
        const attach = (): void => {
          const bar = titlebarBar();
          if (bar === null) return;
          if (element === null) {
            element = document.createElement("span");
            element.className = "tbw-host";
            element.setAttribute("data-tbw-host", "");
            element.style.display = "contents";
            setHost(element);
          }
          if (element.parentElement !== bar) bar.appendChild(element);
          const root = bar.getRootNode();
          if (isShadowRoot(root)) ensureShadowStyles(root);
          if (observer === null) {
            observer = new MutationObserver(() => {
              if (element === null) return;
              if (element.parentElement !== bar) bar.appendChild(element);
              const live = bar.getRootNode();
              if (isShadowRoot(live)) ensureShadowStyles(live);
            });
            observer.observe(bar, { childList: true });
          }
        };
        const wait = (): void => {
          if (titlebarBar() !== null) {
            attach();
            return;
          }
          if (Date.now() - startedAt > 20000) return;
          timer = window.setTimeout(wait, 250);
        };
        wait();
        return () => {
          if (timer !== 0) window.clearTimeout(timer);
          observer?.disconnect();
          element?.remove();
          setHost(null);
        };
      }, []);
      return host;
    }

    /**
     * Workspace chip in the Desktop titlebar.
     *
     * `useWorkspaces` / `useSessions` / `useSessionStatus` are root hooks injected
     * by the slot renderer; `openSession` / `newSession` come from this entry's
     * `inject` face.
     */
    function WorkspaceChip({ useWorkspaces, useSessions, useSessionStatus, useSessionAccess, openSession, newSession, pinSession, unpinSession, archiveSession, unarchiveSession, deleteSession, deleteWorkspace, t }: ChipProps) {
      const workspaceSnapshot = useWorkspaces((state) => state);
      const sessionSnapshot = useSessions((state) => state);
      const statuses = useSessionStatus((state) => state);
      const host = useChipHost();
      interface FlyoutPosition {
        left: number;
        top: number;
        side: "left" | "right";
      }
      const [open, setOpen] = React.useState<boolean>(false);
      const [activeId, setActiveId] = React.useState<string | null>(null);
      const [anchorTop, setAnchorTop] = React.useState<number | null>(null);
      const [subPos, setSubPos] = React.useState<FlyoutPosition | null>(null);
      const [viewportWidth, setViewportWidth] = React.useState<number>(() => window.innerWidth);
      const [menuLeft, setMenuLeft] = React.useState<number>(96);
      const [showArchived, setShowArchived] = React.useState<boolean>(false);
      const [error, setError] = React.useState<string | null>(null);
      const [pendingDelete, setPendingDelete] = React.useState<SessionSummary | null>(null);
      const [deleting, setDeleting] = React.useState<boolean>(false);
      const [deleteError, setDeleteError] = React.useState<string | null>(null);
      const [deletedIds, setDeletedIds] = React.useState<Set<string>>(() => new Set<string>());
      const [deletedWorkspaceIds, setDeletedWorkspaceIds] = React.useState<Set<string>>(() => new Set<string>());
      const [menuContext, setMenuContext] = React.useState<{
        target: { kind: "workspace"; workspaceId: string } | { kind: "session"; sessionId: string };
        x: number;
        y: number;
      } | null>(null);
      const [pendingWorkspaceDelete, setPendingWorkspaceDelete] = React.useState<WorkspaceItem | null>(null);
      const [workspaceDeleteChecked, setWorkspaceDeleteChecked] = React.useState<boolean>(false);
      const [deletingWorkspace, setDeletingWorkspace] = React.useState<boolean>(false);
      const [workspaceDeleteError, setWorkspaceDeleteError] = React.useState<string | null>(null);
      const rootRef = React.useRef<HTMLDivElement>(null);
      const menuRef = React.useRef<HTMLDivElement>(null);
      const subRef = React.useRef<HTMLDivElement>(null);
      const buttonRef = React.useRef<HTMLButtonElement>(null);
      const dialogRef = React.useRef<HTMLDivElement>(null);
      const ctxMenuRef = React.useRef<HTMLDivElement>(null);

      const workspaces: WorkspaceItem[] =
        workspaceSnapshot !== undefined && workspaceSnapshot !== null && Array.isArray(workspaceSnapshot.items)
          ? workspaceSnapshot.items
          : [];
      const visibleWorkspaces: WorkspaceItem[] = workspaces.filter((item) => !deletedWorkspaceIds.has(item.workspaceId));
      const sessions: Record<string, SessionSummary> =
        sessionSnapshot !== undefined && sessionSnapshot !== null && sessionSnapshot.byId !== undefined
          ? sessionSnapshot.byId
          : {};

      const sessionIds: string[] =
        sessionSnapshot !== undefined && sessionSnapshot !== null && Array.isArray(sessionSnapshot.ids)
          ? sessionSnapshot.ids
          : Object.keys(sessions);
      const archivedSessionIds = new Set<string>(workspaceSnapshot?.archivedSessionIds ?? []);
      const pinnedSessionIds = new Set<string>(workspaceSnapshot?.pinnedSessionIds ?? []);

      let currentSessionId: string | null = null;
      for (const id of sessionIds) {
        if ((sessions[id]?.retainedBy?.mainView ?? 0) > 0) {
          currentSessionId = id;
          break;
        }
      }
      const currentWorkspace = currentSessionId === null
        ? undefined
        : visibleWorkspaces.find((item) => Array.isArray(item.sessionIds) && item.sessionIds.includes(currentSessionId));
      // Sessions no workspace claims still belong on the roster, like the
      // sidebar's "Ungrouped" section.
      const ungrouped = ungroupedItem(visibleWorkspaces, sessionIds, sessions, currentSessionId, t);
      const menuWorkspaces: WorkspaceItem[] = ungrouped === undefined ? visibleWorkspaces : [...visibleWorkspaces, ungrouped];
      // The chip reports the whole roster's highest state, so a warning in another
      // workspace still reaches the window's titlebar.
      const global = globalState(menuWorkspaces, statuses, sessions, archivedSessionIds);
      const label = currentWorkspace === undefined ? t("chip.choose") : workspaceTitle(currentWorkspace, t);
      const stateText = statusLabel(global.state, t);
      const ownerTitle = global.workspace !== undefined && (currentWorkspace === undefined || global.workspace.workspaceId !== currentWorkspace.workspaceId)
        ? workspaceTitle(global.workspace, t)
        : undefined;

      const activeWorkspace = menuWorkspaces.find((item) => item.workspaceId === activeId)
        ?? currentWorkspace
        ?? menuWorkspaces[0];
      const activeSessions =
        activeWorkspace === undefined
          ? []
          : visibleSessions(activeWorkspace, sessions, currentSessionId, pinnedSessionIds, archivedSessionIds).filter(
              (session) => !deletedIds.has(session.id),
            );
      const archivedSessions: SessionSummary[] =
        activeWorkspace === undefined
          ? []
          : (Array.isArray(activeWorkspace.sessionIds) ? activeWorkspace.sessionIds : [])
              .filter((id) => archivedSessionIds.has(id))
              .map((id) => sessions[id])
              .filter(
                (session): session is SessionSummary =>
                  session !== undefined &&
                  session.origin !== "subagent" &&
                  !deletedIds.has(session.id) &&
                  !(session.blank === true && session.id !== currentSessionId),
              );

      const openMenu = () => {
        setActiveId(currentWorkspace === undefined ? null : currentWorkspace.workspaceId);
        setAnchorTop(null);
        setSubPos(null);
        setOpen(true);
      };

      React.useEffect(() => {
        ensureStyles();
      }, []);

      React.useEffect(() => {
        if (!open) setMenuContext(null);
      }, [open]);

      React.useEffect(() => {
        setMenuContext(null);
      }, [activeId, showArchived]);

      React.useEffect(() => {
        if (menuContext === null) return undefined;
        const onPointerDown = (event: PointerEvent) => {
          const path = event.composedPath();
          if (ctxMenuRef.current !== null && path.includes(ctxMenuRef.current)) return;
          setMenuContext(null);
        };
        const onKey = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          setMenuContext(null);
        };
        document.addEventListener("pointerdown", onPointerDown, true);
        document.addEventListener("keydown", onKey, true);
        return () => {
          document.removeEventListener("pointerdown", onPointerDown, true);
          document.removeEventListener("keydown", onKey, true);
        };
      }, [menuContext]);

      // Pin/archive act in place: the flyout stays open so the list can update.
      const act = (action: () => Promise<unknown> | unknown) => {
        setError(null);
        Promise.resolve()
          .then(action)
          .then((result) => {
            if (result !== null && typeof result === "object" && (result as { ok?: boolean }).ok === false) {
              const message = (result as { error?: { message?: string } }).error?.message ?? "request failed";
              throw new Error(message);
            }
          })
          .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
      };

      React.useEffect(() => {
        setShowArchived(false);
      }, [open, activeId]);

      React.useEffect(() => {
        const onResize = () => setViewportWidth(window.innerWidth);
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
      }, []);

      // The menu hangs under the chip; read its rect when it opens.
      React.useLayoutEffect(() => {
        if (!open) return;
        const button = buttonRef.current;
        if (button === null) return;
        const rect = button.getBoundingClientRect();
        setMenuLeft(Math.max(8, Math.min(Math.round(rect.left), viewportWidth - 232)));
      }, [open, viewportWidth]);

      // Place the conversation flyout beside the menu: right when it fits,
      // otherwise left, vertically aligned to the hovered workspace row and
      // clamped inside the viewport. Recompute after layout (rAF) and whenever
      // either panel changes size, so a late stylesheet or a taller list cannot
      // leave the flyout at a stale position.
      React.useLayoutEffect(() => {
        if (!open || activeWorkspace === undefined) {
          setSubPos(null);
          return undefined;
        }
        const compute = () => {
          const menu = menuRef.current;
          if (menu === null) return;
          const sub = subRef.current;
          const menuRect = menu.getBoundingClientRect();
          const subRect = sub === null ? null : sub.getBoundingClientRect();
          const styled = subRect !== null && subRect.width > 0 && subRect.width < window.innerWidth;
          const width = styled ? subRect.width : 300;
          const height = styled && subRect.height > 0 ? subRect.height : 320;
          const barHeight = Number.parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--dsh-windows-titlebar-height")) || 40;
          const viewportHeight = window.innerHeight;
          const fitsRight = menuRect.right + 2 + width <= window.innerWidth - 8;
          const nextLeft = fitsRight
            ? Math.round(menuRect.right + 2)
            : Math.max(8, Math.round(menuRect.left - width - 2));
          const wanted = anchorTop === null ? barHeight + 4 : anchorTop;
          const nextTop = Math.max(barHeight + 4, Math.min(Math.round(wanted), viewportHeight - 8 - height));
          setSubPos((current) =>
            current !== null && current.left === nextLeft && current.top === nextTop && current.side === (fitsRight ? "right" : "left")
              ? current
              : { left: nextLeft, top: nextTop, side: fitsRight ? "right" : "left" },
          );
        };
        compute();
        const raf = window.requestAnimationFrame(compute);
        const observer = typeof ResizeObserver === "function" ? new ResizeObserver(compute) : null;
        if (observer !== null) {
          if (menuRef.current !== null) observer.observe(menuRef.current);
          if (subRef.current !== null) observer.observe(subRef.current);
        }
        window.addEventListener("resize", compute);
        return () => {
          window.cancelAnimationFrame(raf);
          if (observer !== null) observer.disconnect();
          window.removeEventListener("resize", compute);
        };
      }, [open, activeId, anchorTop, viewportWidth, activeWorkspace === undefined ? null : activeWorkspace.workspaceId]);


      const run = (action: () => unknown) => {
        setOpen(false);
        setError(null);
        Promise.resolve(action()).catch((reason) => {
          setError(reason instanceof Error ? reason.message : String(reason));
        });
      };

      React.useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event: PointerEvent) => {
          // Events from the chip's shadow root are retargeted; composedPath
          // still names the real nodes.
          const path = event.composedPath();
          if (rootRef.current !== null && path.includes(rootRef.current)) return;
          if (menuRef.current !== null && path.includes(menuRef.current)) return;
          if (subRef.current !== null && path.includes(subRef.current)) return;
          if (dialogRef.current !== null && path.includes(dialogRef.current)) return;
          if (ctxMenuRef.current !== null && path.includes(ctxMenuRef.current)) return;
          setOpen(false);
        };
        // The panels sit above every in-page layer, so a dialog that opens
        // while the menu is up would otherwise be behind it.
        const closeOnModal = () => {
          if (hasVisibleModal()) setOpen(false);
        };
        const observer = new MutationObserver(closeOnModal);
        observer.observe(document.body, { childList: true, subtree: true });
        closeOnModal();
        document.addEventListener("pointerdown", onPointerDown, true);
        return () => {
          observer.disconnect();
          document.removeEventListener("pointerdown", onPointerDown, true);
        };
      }, [open]);

      React.useEffect(() => {
        if (!open || menuRef.current === null) return;
        const target = menuRef.current.querySelector<HTMLElement>('[data-current="true"]') ?? menuRef.current.querySelector<HTMLElement>("button");
        if (target !== null) target.focus();
      }, [open]);

      const onMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const menu = menuRef.current;
        if (menu === null) return;
        if (event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          if (buttonRef.current !== null) buttonRef.current.focus();
          return;
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          const first = subRef.current === null ? null : subRef.current.querySelector<HTMLElement>("button");
          if (first !== null) first.focus();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const rows = [...menu.querySelectorAll<HTMLButtonElement>("button")];
        if (rows.length === 0) return;
        const index = rows.findIndex((row) => row === document.activeElement);
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const next = rows[(index + delta + rows.length) % rows.length];
        if (next !== undefined) next.focus();
      };

      const onSubKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          if (buttonRef.current !== null) buttonRef.current.focus();
          return;
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          const active = menuRef.current === null ? null : menuRef.current.querySelector<HTMLElement>('[data-active="true"]');
          if (active !== null) active.focus();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const sub = subRef.current;
        if (sub === null) return;
        const rows = [...sub.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
        if (rows.length === 0) return;
        const index = rows.findIndex((row) => row === document.activeElement);
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const next = rows[(index + delta + rows.length) % rows.length];
        if (next !== undefined) next.focus();
      };

      if (host === null) return null;

      const chipNode = reactDom.createPortal(h(
          "div",
          { className: "tbw-root", ref: rootRef },
          h(
            "button",
            {
              type: "button",
              ref: buttonRef,
              className: "tbw-button",
              "aria-haspopup": "menu",
              "aria-expanded": open,
              "aria-label": stateText === "" ? t("chip.aria", { name: label }) : t("chip.aria", { name: label }) + "，" + stateText + (ownerTitle === undefined ? "" : "（" + ownerTitle + "）"),
              title: currentWorkspace === undefined ? t("chip.choose") : [label, workspacePath(currentWorkspace), stateText, ownerTitle === undefined ? undefined : "（" + ownerTitle + "）"].filter(Boolean).join("\n"),
              onMouseDown: (event) => event.preventDefault(),
              onClick: () => (open ? setOpen(false) : openMenu()),
            },
            global.state !== "idle" ? h("span", { className: "tbw-dot", "aria-hidden": true }, h(ChipStatus, { state: global.state, size: dotSize(global.state) })) : null,
            h("span", { className: "tbw-name" }, label),
          ),
          error !== null ? h("span", { className: "tbw-error", role: "status", title: error }, "!") : null,
      ), host);
      const menuNode = open
          ? reactDom.createPortal(h(
              "div",
              {
                className: "tbw-menu",
                ref: menuRef,
                style: { left: menuLeft + "px" },
                onKeyDown: onMenuKeyDown,
              },
              h("div", { className: "tbw-menuLabel" }, t("menu.workspaces")),
              menuWorkspaces.length === 0
                ? h("div", { className: "tbw-empty" }, t("menu.empty"))
                : menuWorkspaces.map((item) => {
                    const rowState = workspaceState(item, statuses, sessions, archivedSessionIds);
                    const active = activeWorkspace !== undefined && activeWorkspace.workspaceId === item.workspaceId;
                    const isCurrent = currentWorkspace !== undefined && currentWorkspace.workspaceId === item.workspaceId;
                    return h(
                      "button",
                      {
                        key: item.workspaceId,
                        type: "button",
                        role: "menuitem",
                        className: "tbw-item",
                        "data-active": active,
                        "data-current": isCurrent,
                        "aria-current": isCurrent ? "true" : undefined,
                        title: [workspaceTitle(item, t), workspacePath(item), statusLabel(rowState, t)].filter(Boolean).join("\n"),
                        onMouseEnter: (event) => {
                          setActiveId(item.workspaceId);
                          setAnchorTop(event.currentTarget.getBoundingClientRect().top);
                        },
                        onFocus: (event) => {
                          setActiveId(item.workspaceId);
                          setAnchorTop(event.currentTarget.getBoundingClientRect().top);
                        },
                        onClick: () => {
                          const target = bestSession(item, sessions, statuses, archivedSessionIds);
                          if (target !== undefined) run(() => openSession(target.id));
                          else if (item.workspaceId !== UNGROUPED) run(() => newSession(item.workspaceId));
                        },
                        onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => {
                          if (item.workspaceId === UNGROUPED) return;
                          event.preventDefault();
                          setMenuContext({
                            target: { kind: "workspace", workspaceId: item.workspaceId },
                            x: event.clientX,
                            y: event.clientY,
                          });
                        },
                      },
                      rowState !== "idle"
                        ? h("span", { className: "tbw-dot", "aria-hidden": true }, h(StateDot, { state: rowState, size: dotSize(rowState) }))
                        : h("span", { className: "tbw-dot", "aria-hidden": true }),
                      h("span", { className: "tbw-itemName" }, workspaceTitle(item, t)),
                      isCurrent ? h("span", { className: "tbw-check", "aria-hidden": true }, "\u2713") : null,
                    );
                  }),
            ), document.body)
          : null;
      const subNode = open && activeWorkspace !== undefined
          ? reactDom.createPortal(h(
              "div",
              {
                className: "tbw-sub",
                ref: subRef,
                role: "menu",
                "aria-label": t("menu.sessions"),
                style: {
                  left: (subPos === null ? menuLeft + 226 : subPos.left) + "px",
                  top: (subPos === null ? 44 : subPos.top) + "px",
                },
                onKeyDown: onSubKeyDown,
              },
              h(
                "div",
                { className: "tbw-subHead", title: workspacePath(activeWorkspace) },
                workspaceTitle(activeWorkspace, t),
              ),
              activeWorkspace.workspaceId === UNGROUPED
                ? null
                : h(
                    "button",
                    {
                      type: "button",
                      className: "tbw-new",
                      onClick: () => {
                        setError(null);
                        Promise.resolve(newSession(activeWorkspace.workspaceId)).catch((reason) => {
                          setError(reason instanceof Error ? reason.message : String(reason));
                        });
                      },
                    },
                    h("span", { className: "tbw-plus", "aria-hidden": true }, IconNewChatRegular === undefined ? "+" : h(IconNewChatRegular, { size: 16 })),
                    h("span", { className: "tbw-itemName" }, t("menu.new")),
                  ),
              activeSessions.length === 0
                ? h("div", { className: "tbw-empty" }, t("menu.emptySessions"))
                : activeSessions.map((session) =>
                    h(SessionRow, {
                      key: session.id,
                      session,
                      state: sessionState(lookup(statuses, session.id)),
                      current: session.id === currentSessionId,
                      pinned: pinnedSessionIds.has(session.id),
                      archived: false,
                      useSessionAccess,
                      onOpen: () => run(() => openSession(session.id)),
                      onPin: () =>
                        act(() =>
                          pinnedSessionIds.has(session.id) ? unpinSession(session.id) : pinSession(session.id),
                        ),
                      onArchive: () => act(() => archiveSession(session.id)),
                      onUnarchive: () => act(() => unarchiveSession(session.id)),
                      onContextMenu: (event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setMenuContext({
                          target: { kind: "session", sessionId: session.id },
                          x: event.clientX,
                          y: event.clientY,
                        });
                      },
                      t,
                    }),
                  ),
              archivedSessions.length === 0
                ? null
                : h(
                    "button",
                    {
                      type: "button",
                      className: "tbw-archivedToggle",
                      onClick: () => setShowArchived((current) => !current),
                    },
                    (showArchived ? t("menu.hideArchived") : t("menu.archived")) + " (" + archivedSessions.length + ")",
                  ),
              showArchived
                ? archivedSessions.map((session) =>
                    h(SessionRow, {
                      key: session.id,
                      session,
                      state: sessionState(lookup(statuses, session.id)),
                      current: session.id === currentSessionId,
                      pinned: false,
                      archived: true,
                      useSessionAccess,
                      onOpen: () => run(() => openSession(session.id)),
                      onPin: () => {},
                      onArchive: () => {},
                      onUnarchive: () => act(() => unarchiveSession(session.id)),
                      onDelete: () => {
                        setDeleteError(null);
                        setPendingDelete(session);
                      },
                      onContextMenu: (event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setMenuContext({
                          target: { kind: "session", sessionId: session.id },
                          x: event.clientX,
                          y: event.clientY,
                        });
                      },
                      t,
                    }),
                  )
                : null,
            ), document.body)
          : null;
      const confirmDelete = () => {
        if (pendingDelete === null || deleting) return;
        const target = pendingDelete;
        setDeleting(true);
        setDeleteError(null);
        Promise.resolve(deleteSession(target.id))
          .then(() => {
            setDeletedIds((current) => {
              const next = new Set(current);
              next.add(target.id);
              return next;
            });
            setPendingDelete(null);
          })
          .catch((reason) => setDeleteError(reason instanceof Error ? reason.message : String(reason)))
          .finally(() => setDeleting(false));
      };
      const deleteDialogNode =
        pendingDelete === null
          ? null
          : h(DeleteDialog, {
              session: pendingDelete,
              t,
              deleting,
              error: deleteError,
              dialogRef,
              onCancel: () => {
                if (deleting) return;
                setPendingDelete(null);
                setDeleteError(null);
              },
              onConfirm: confirmDelete,
            });
      const ctxTarget = menuContext?.target;
      const ctxWorkspace =
        ctxTarget?.kind === "workspace"
          ? menuWorkspaces.find((item) => item.workspaceId === ctxTarget.workspaceId)
          : undefined;
      const ctxSession = ctxTarget?.kind === "session" ? sessions[ctxTarget.sessionId] : undefined;
      const contextMenuNode =
        menuContext === null || (ctxWorkspace === undefined && ctxSession === undefined)
          ? null
          : ctxWorkspace !== undefined
            ? reactDom.createPortal(
                h(
                  "div",
                  {
                    className: "tbw-ctx",
                    role: "menu",
                    ref: ctxMenuRef,
                    style: {
                      left: Math.max(8, Math.min(menuContext.x, window.innerWidth - 180)) + "px",
                      top: Math.max(8, Math.min(menuContext.y, window.innerHeight - 44)) + "px",
                    },
                  },
                  h(
                    "button",
                    {
                      type: "button",
                      role: "menuitem",
                      className: "tbw-ctxItem tbw-ctxItemDanger",
                      onClick: () => {
                        setMenuContext(null);
                        setWorkspaceDeleteError(null);
                        setWorkspaceDeleteChecked(false);
                        setPendingWorkspaceDelete(ctxWorkspace);
                      },
                    },
                    iconNode(IconTrashOutline, 14),
                    h("span", null, t("menu.deleteWorkspace")),
                  ),
                ),
                document.body,
              )
            : ctxSession !== undefined
              ? h(SessionContextMenu, {
                  session: ctxSession,
                  pinned: pinnedSessionIds.has(ctxSession.id),
                  archived: archivedSessionIds.has(ctxSession.id) || ctxSession.archived === true,
                  useSessionAccess,
                  x: menuContext.x,
                  y: menuContext.y,
                  menuRef: ctxMenuRef,
                  onPin: () => {
                    setMenuContext(null);
                    act(() =>
                      pinnedSessionIds.has(ctxSession.id) ? unpinSession(ctxSession.id) : pinSession(ctxSession.id),
                    );
                  },
                  onArchive: () => {
                    setMenuContext(null);
                    act(() => archiveSession(ctxSession.id));
                  },
                  onUnarchive: () => {
                    setMenuContext(null);
                    act(() => unarchiveSession(ctxSession.id));
                  },
                  onDelete: () => {
                    setMenuContext(null);
                    setDeleteError(null);
                    setPendingDelete(ctxSession);
                  },
                  t,
                })
              : null;
      const confirmWorkspaceDelete = () => {
        if (pendingWorkspaceDelete === null || deletingWorkspace) return;
        const target = pendingWorkspaceDelete;
        setDeletingWorkspace(true);
        setWorkspaceDeleteError(null);
        Promise.resolve(deleteWorkspace(target.workspaceId, workspaceDeleteChecked))
          .then(() => {
            setDeletedWorkspaceIds((current) => {
              const next = new Set(current);
              next.add(target.workspaceId);
              return next;
            });
            setPendingWorkspaceDelete(null);
            setMenuContext(null);
          })
          .catch((reason) => setWorkspaceDeleteError(reason instanceof Error ? reason.message : String(reason)))
          .finally(() => setDeletingWorkspace(false));
      };
      const workspaceDeleteDialogNode =
        pendingWorkspaceDelete === null
          ? null
          : h(DeleteWorkspaceDialog, {
              workspace: pendingWorkspaceDelete,
              sessionCount: Array.isArray(pendingWorkspaceDelete.sessionIds) ? pendingWorkspaceDelete.sessionIds.length : 0,
              checked: workspaceDeleteChecked,
              onToggle: setWorkspaceDeleteChecked,
              t,
              deleting: deletingWorkspace,
              error: workspaceDeleteError,
              dialogRef,
              onCancel: () => {
                if (deletingWorkspace) return;
                setPendingWorkspaceDelete(null);
                setWorkspaceDeleteError(null);
              },
              onConfirm: confirmWorkspaceDelete,
            });
      return h(
        React.Fragment,
        null,
        chipNode,
        menuNode === null && subNode === null ? null : reactDom.createPortal(h(React.Fragment, null, menuNode, subNode), document.body),
        deleteDialogNode,
        contextMenuNode,
        workspaceDeleteDialogNode,
      );
    }

    const inject = ["slots", "locale", "uiWorkspace", "workspaces"];

    function apply(ctx: ClientContext) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), "titlebar-workspace: dictionaries");
      // Keep the stylesheet alive across HMR swaps: the previous bundle's teardown
      // can remove a style tag inserted by the incoming bundle, and then nothing
      // would re-add it (unstyled menu/flyout landing in normal flow).
      ctx.effect(() => {
        ensureStyles();
        const observer = new MutationObserver(() => ensureStyles());
        observer.observe(document.head, { childList: true });
        return () => observer.disconnect();
      }, "titlebar-workspace: styles");

      ctx.slots.inject(SLOT, () =>
        ctx.slots.register(
          {
            name: SLOT,
            id: CELL_ID,
            order: 5,
            locale: NS,
            inject: () => ({
              openSession: (sessionId: string) => ctx.uiWorkspace.openSession(sessionId),
              newSession: (workspaceId: string) => ctx.uiWorkspace.startSession(workspaceId),
              pinSession: (sessionId: string) => ctx.workspaces.pinSession(sessionId),
              unpinSession: (sessionId: string) => ctx.workspaces.unpinSession(sessionId),
              archiveSession: (sessionId: string) => ctx.workspaces.archiveSession(sessionId),
              unarchiveSession: (sessionId: string) => ctx.workspaces.unarchiveSession(sessionId),
              deleteSession: async (sessionId: string) => {
                const response = await fetch(DELETE_API, {
                  method: "POST",
                  credentials: "same-origin",
                  headers: { "content-type": "application/json", "x-dsh-titlebar-workspace": "1" },
                  body: JSON.stringify({ sessionId }),
                });
                const payload = (await response.json().catch(() => undefined)) as
                  | { ok?: boolean; error?: string }
                  | undefined;
                if (!response.ok || payload?.ok === false) {
                  throw new Error(typeof payload?.error === "string" ? payload.error : `HTTP ${response.status}`);
                }
                return payload;
              },
              deleteWorkspace: async (workspaceId: string, deleteSessions: boolean) => {
                const response = await fetch(DELETE_WORKSPACE_API, {
                  method: "POST",
                  credentials: "same-origin",
                  headers: { "content-type": "application/json", "x-dsh-titlebar-workspace": "1" },
                  body: JSON.stringify({ workspaceId, deleteSessions }),
                });
                const payload = (await response.json().catch(() => undefined)) as
                  | { ok?: boolean; error?: string }
                  | undefined;
                if (!response.ok || payload?.ok === false) {
                  throw new Error(typeof payload?.error === "string" ? payload.error : `HTTP ${response.status}`);
                }
                return payload;
              },
            }),
          },
          WorkspaceChip,
        ),
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
