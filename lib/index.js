/**
 * Host half of the titlebar workspace chip.
 *
 * The chip itself is browser-side; this entry owns the two small HTTP routes
 * that let it delete an archived conversation. The deletion sequence is an
 * original implementation modelled on the behaviour of
 * @michengai/dsh-archive-manager 1.3.6 (Apache-2.0, MichengAI): cascade
 * subagent sessions, drop the projection-cache row, clear the spill directory,
 * remove the transcript directory, update the workspace registry, and
 * broadcast the removal. No code was copied from that project.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { rm } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
const DELETE_PATH = "/dsh-titlebar-workspace/delete-archived";
const DELETE_WORKSPACE_PATH = "/dsh-titlebar-workspace/delete-workspace";
const MUTATION_HEADER = "x-dsh-titlebar-workspace";
const MAX_BODY_BYTES = 64 * 1024;
const SESSION_ID = /^session-[A-Za-z0-9-]+$/;
export const inject = ["webServer"];
function dshHome() {
    const fromEnv = process.env.DSH_HOME;
    if (typeof fromEnv === "string" && fromEnv.trim() !== "")
        return resolve(fromEnv);
    return join(homedir(), ".dsh");
}
function sessionsRoot() {
    return join(dshHome(), "sessions");
}
/** Session ids currently accounted by one workspace, from the registry entity or table record. */
function workspaceSessionIds(registry, workspaceId) {
    try {
        const entity = registry?.get?.(workspaceId);
        const entityIds = entity?.sessionIds;
        if (Array.isArray(entityIds))
            return entityIds.filter((id) => typeof id === "string");
        const record = registry?.requireTable?.()?.get?.(workspaceId) ?? entity?.record;
        const recordIds = record?.sessionIds;
        if (Array.isArray(recordIds))
            return recordIds.filter((id) => typeof id === "string");
    }
    catch {
        // fall through to empty
    }
    return [];
}
/** Spill directory naming used by @deepseek-ai/dsh-spill-local. */
function spillSessionDir(root, sessionId) {
    const hash = createHash("sha256").update(sessionId).digest("hex").slice(0, 12);
    return join(root, `session-${hash}`);
}
function warn(ctx, message, error) {
    try {
        ctx.logger?.warn?.(`[titlebar-workspace] ${message}`, error);
    }
    catch {
        // diagnostics must never fail a request
    }
}
async function storedHeaders(persistence) {
    if (persistence === undefined || typeof persistence.list !== "function")
        return [];
    try {
        const snapshots = await persistence.list();
        if (!Array.isArray(snapshots))
            return [];
        return snapshots.map((snapshot) => snapshot?.header).filter((header) => header !== undefined);
    }
    catch {
        return [];
    }
}
function cleanEmptyProjectDir(sessionDir, root) {
    try {
        const parent = dirname(sessionDir);
        if (parent === root || dirname(parent) !== root)
            return;
        if (readdirSync(parent).length === 0)
            rmSync(parent, { recursive: true, force: true });
    }
    catch {
        // best effort
    }
}
function removeTranscriptDir(ctx, persistence, sessionId, header) {
    const root = resolve(sessionsRoot());
    let path;
    try {
        const location = typeof persistence?.locate === "function" ? persistence.locate(header) : undefined;
        if (location !== undefined && typeof location.path === "string")
            path = location.path;
    }
    catch (error) {
        warn(ctx, `locate failed for ${sessionId}`, error);
    }
    if (path === undefined) {
        try {
            if (existsSync(root)) {
                for (const entry of readdirSync(root)) {
                    const candidate = join(root, entry, sessionId);
                    if (existsSync(candidate)) {
                        path = join(candidate, "session");
                        break;
                    }
                }
            }
        }
        catch {
            // fall through to the throwing check below
        }
    }
    if (path === undefined)
        throw new Error("session transcript not found");
    const dir = dirname(path);
    const resolvedDir = resolve(dir);
    if (!resolvedDir.startsWith(root + sep) || basename(resolvedDir) !== sessionId) {
        throw new Error("refusing to delete outside the session store");
    }
    rmSync(resolvedDir, { recursive: true, force: true });
    cleanEmptyProjectDir(resolvedDir, root);
}
async function deleteSessionCore(ctx, sessionId, visited) {
    if (visited.has(sessionId))
        return;
    visited.add(sessionId);
    const sessions = ctx.get("sessions");
    const persistence = ctx.get("sessionPersistence");
    const projectionCache = ctx.get("sessionProjectionCache");
    const registry = ctx.get("workspaceRegistry");
    const spill = ctx.get("spillStore");
    const live = sessions?.get?.(sessionId);
    let snapshot;
    try {
        snapshot = await persistence?.stat?.(sessionId);
    }
    catch {
        snapshot = undefined;
    }
    const header = live?.header ?? snapshot?.header;
    if (header === undefined)
        throw new Error("session not found");
    // 1. Cascade subagent sessions (fork branches are independent and excluded).
    const children = new Set();
    try {
        if (typeof sessions?.list === "function") {
            for (const child of sessions.list()) {
                const childHeader = child?.header;
                if (childHeader?.parentSession === sessionId && childHeader?.origin === "subagent")
                    children.add(child.id);
            }
        }
    }
    catch (error) {
        warn(ctx, `live descendant enumeration failed for ${sessionId}`, error);
    }
    for (const stored of await storedHeaders(persistence)) {
        if (stored?.parentSession === sessionId && stored?.origin === "subagent")
            children.add(stored.id);
    }
    for (const childId of children) {
        try {
            await deleteSessionCore(ctx, childId, visited);
        }
        catch (error) {
            warn(ctx, `cascade delete failed for ${childId}`, error);
        }
    }
    // 2. Detach a live handle, or publish the standard removal for a cold one.
    if (live !== undefined) {
        try {
            await sessions.flush?.(live);
        }
        catch (error) {
            warn(ctx, `flush before delete failed for ${sessionId}`, error);
        }
        try {
            const entry = sessions.liveEntryFor?.(live);
            if (entry !== undefined && typeof sessions.detachEntered === "function")
                sessions.detachEntered(entry);
        }
        catch (error) {
            warn(ctx, `detach before delete failed for ${sessionId}`, error);
        }
    }
    else if (typeof persistence?.prepare === "function" && typeof sessions?.enter === "function") {
        try {
            const preparation = await persistence.prepare(sessionId);
            const session = preparation?.session ?? preparation;
            const detach = sessions.enter(session);
            try {
                sessions.announce?.(session);
            }
            finally {
                detach?.();
                preparation?.[Symbol.dispose]?.();
            }
        }
        catch (error) {
            warn(ctx, `cold removal broadcast failed for ${sessionId}`, error);
        }
    }
    // 3. Projection cache row.
    try {
        const table = projectionCache?.requireTable?.();
        await table?.delete?.(sessionId);
    }
    catch (error) {
        warn(ctx, `projection cache cleanup failed for ${sessionId}`, error);
    }
    // 4. Spill directory.
    try {
        if (typeof spill?.root === "string") {
            await rm(spillSessionDir(spill.root, sessionId), { recursive: true, force: true });
        }
    }
    catch (error) {
        warn(ctx, `spill cleanup failed for ${sessionId}`, error);
    }
    // 5. Transcript directory.
    removeTranscriptDir(ctx, persistence, sessionId, header);
    // 6. Workspace registry state: account membership, archive set, indexes.
    try {
        const state = registry?.requireState?.();
        const table = registry?.requireTable?.();
        if (state?.workspaceIds !== undefined && typeof table?.get === "function") {
            for (const workspaceId of state.workspaceIds) {
                const record = table.get(workspaceId);
                if (record === undefined || !Array.isArray(record.sessionIds) || !record.sessionIds.includes(sessionId))
                    continue;
                try {
                    const next = await table.update?.(workspaceId, (current) => ({
                        ...current,
                        sessionIds: current.sessionIds.filter((id) => id !== sessionId),
                        updatedAt: new Date().toISOString(),
                    }));
                    const entity = registry?.entities?.get?.(workspaceId);
                    if (entity !== undefined)
                        entity.record = next;
                }
                catch (error) {
                    warn(ctx, `workspace account update failed for ${workspaceId}`, error);
                }
            }
        }
        const archived = state?.archivedSessionIds;
        const pinned = state?.pinnedSessionIds;
        const nextArchived = Array.isArray(archived) ? archived.filter((id) => id !== sessionId) : undefined;
        const nextPinned = Array.isArray(pinned) ? pinned.filter((id) => id !== sessionId) : undefined;
        const archivedChanged = nextArchived !== undefined && nextArchived.length !== archived.length;
        const pinnedChanged = nextPinned !== undefined && nextPinned.length !== pinned.length;
        if (archivedChanged || pinnedChanged) {
            try {
                await registry.setState?.({
                    ...state,
                    ...(nextArchived === undefined ? {} : { archivedSessionIds: nextArchived }),
                    ...(nextPinned === undefined ? {} : { pinnedSessionIds: nextPinned }),
                });
            }
            catch (error) {
                warn(ctx, `archived/pinned state cleanup failed for ${sessionId}`, error);
            }
        }
        for (const mapName of ["headers", "sessionPaths", "invalidSessionPaths"]) {
            try {
                registry?.[mapName]?.delete?.(sessionId);
            }
            catch {
                // internal index; best effort
            }
        }
    }
    catch (error) {
        warn(ctx, `workspace registry cleanup failed for ${sessionId}`, error);
    }
    // 7. Broadcast the removal to every connected frontend.
    try {
        ctx.emit?.("api-session/removed", sessionId);
    }
    catch (error) {
        warn(ctx, `removal broadcast failed for ${sessionId}`, error);
    }
}
function sendJson(res, status, body) {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
}
function headerOf(request, name) {
    const value = request.headers?.[name];
    return Array.isArray(value) ? value[0] : value;
}
function isLoopbackHostname(hostname) {
    const value = hostname.toLowerCase().replace(/^\[|\]$/g, "");
    return value === "localhost" || value === "localhost." || value === "::1" || value.startsWith("127.") || value.startsWith("::ffff:127.");
}
/** Same-origin browser mutation from a loopback page. */
function isTrustedLocal(request) {
    if (headerOf(request, MUTATION_HEADER) !== "1")
        return false;
    const address = request.socket?.remoteAddress?.toLowerCase().replace(/^\[|\]$/g, "");
    if (address === undefined || !isLoopbackHostname(address))
        return false;
    const host = headerOf(request, "host");
    if (host === undefined || host === "")
        return false;
    const site = headerOf(request, "sec-fetch-site");
    if (site !== undefined && site !== "same-origin")
        return false;
    let hostUrl;
    try {
        hostUrl = new URL(`http://${host}`);
    }
    catch {
        return false;
    }
    if (!isLoopbackHostname(hostUrl.hostname))
        return false;
    const origin = headerOf(request, "origin");
    if (origin === undefined || origin === "")
        return true;
    try {
        const originUrl = new URL(origin);
        return originUrl.host === hostUrl.host && isLoopbackHostname(originUrl.hostname);
    }
    catch {
        return false;
    }
}
async function readJsonBody(request) {
    if (typeof request[Symbol.asyncIterator] !== "function")
        return undefined;
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        const buffer = typeof chunk === "string" ? Buffer.from(chunk) : Buffer.from(chunk);
        size += buffer.length;
        if (size > MAX_BODY_BYTES)
            return undefined;
        chunks.push(buffer);
    }
    try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        return typeof parsed === "object" && parsed !== null ? parsed : undefined;
    }
    catch {
        return undefined;
    }
}
function capability(ctx) {
    const registry = ctx.get("workspaceRegistry");
    const persistence = ctx.get("sessionPersistence");
    if (typeof registry?.requireState !== "function")
        return { ok: false, reason: "workspaceRegistry state is unavailable" };
    if (typeof registry?.setState !== "function")
        return { ok: false, reason: "workspaceRegistry updates are unavailable" };
    if (typeof persistence?.locate !== "function")
        return { ok: false, reason: "session persistence cannot locate transcripts" };
    return { ok: true };
}
export function apply(ctx) {
    const server = ctx.get("webServer");
    if (server === undefined || typeof server.register !== "function") {
        warn(ctx, "webServer is unavailable; delete routes not registered");
        return;
    }
    const registerRoutes = () => {
        const disposers = [];
        const register = (route) => {
            const dispose = server.register(route);
            if (typeof dispose === "function")
                disposers.push(dispose);
        };
        register({
            kind: "exact",
            path: DELETE_PATH,
            handler: async (request, response) => {
                if (!isTrustedLocal(request))
                    return sendJson(response, 403, { ok: false, error: "forbidden" });
                if (request.method !== "POST")
                    return sendJson(response, 405, { ok: false, error: "method not allowed" });
                const body = await readJsonBody(request);
                const sessionId = body?.sessionId;
                if (typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) {
                    return sendJson(response, 400, { ok: false, error: "invalid sessionId" });
                }
                const caps = capability(ctx);
                if (!caps.ok)
                    return sendJson(response, 501, { ok: false, error: caps.reason });
                const registry = ctx.get("workspaceRegistry");
                const state = registry?.requireState?.();
                const archived = state?.archivedSessionIds;
                if (!Array.isArray(archived) || !archived.includes(sessionId)) {
                    return sendJson(response, 409, { ok: false, error: "session is not archived" });
                }
                try {
                    await deleteSessionCore(ctx, sessionId, new Set());
                    return sendJson(response, 200, { ok: true, deletedSessionIds: [sessionId] });
                }
                catch (error) {
                    warn(ctx, `delete failed for ${sessionId}`, error);
                    return sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : "delete failed" });
                }
            },
        });
        register({
            kind: "exact",
            path: DELETE_WORKSPACE_PATH,
            handler: async (request, response) => {
                if (!isTrustedLocal(request))
                    return sendJson(response, 403, { ok: false, error: "forbidden" });
                if (request.method !== "POST")
                    return sendJson(response, 405, { ok: false, error: "method not allowed" });
                const body = await readJsonBody(request);
                const workspaceId = body?.workspaceId;
                const deleteSessions = body?.deleteSessions === true;
                if (typeof workspaceId !== "string" || workspaceId.trim() === "") {
                    return sendJson(response, 400, { ok: false, error: "invalid workspaceId" });
                }
                const registry = ctx.get("workspaceRegistry");
                if (typeof registry?.get !== "function" || typeof registry?.delete !== "function") {
                    return sendJson(response, 501, { ok: false, error: "workspace registry is unavailable" });
                }
                if (registry.get(workspaceId) === undefined) {
                    return sendJson(response, 404, { ok: false, error: "workspace not found" });
                }
                const sessionIds = deleteSessions ? workspaceSessionIds(registry, workspaceId) : [];
                const deletedSessionIds = [];
                const failures = [];
                for (const sessionId of sessionIds) {
                    try {
                        await deleteSessionCore(ctx, sessionId, new Set());
                        deletedSessionIds.push(sessionId);
                    }
                    catch (error) {
                        failures.push({ sessionId, message: error instanceof Error ? error.message : String(error) });
                    }
                }
                try {
                    await registry.delete(workspaceId);
                }
                catch (error) {
                    warn(ctx, `workspace delete failed for ${workspaceId}`, error);
                    return sendJson(response, 500, {
                        ok: false,
                        error: error instanceof Error ? error.message : "workspace delete failed",
                        deletedSessionIds,
                        failures,
                    });
                }
                return sendJson(response, 200, {
                    ok: failures.length === 0,
                    workspaceDeleted: true,
                    deletedSessionIds,
                    failures,
                    ...(failures.length === 0 ? {} : { error: `${failures.length} conversation(s) could not be deleted` }),
                });
            },
        });
        return () => {
            for (const dispose of disposers) {
                try {
                    dispose();
                }
                catch {
                    // disposal must be best effort
                }
            }
        };
    };
    if (typeof ctx.effect === "function")
        ctx.effect(() => registerRoutes(), "titlebar-workspace: delete routes");
    else
        registerRoutes();
}
