// dsh-oneclick-restart host half (v0.2.1).
//
// Exposes three same-origin routes used by the settings card:
//   GET  /oneclick-restart/status   live state + diagnostics
//   GET  /oneclick-restart/token    per-boot CSRF capability
//   POST /oneclick-restart/restart  validate, then start the detached restarter
//
// Safety properties:
//   - restart never runs in-process; a Windows scheduled task launches
//     restart-app.ps1 through the hidden wscript shell so it survives the kill;
//   - the live agent registry is authoritative and fail-closed: if it cannot
//     be read the restart is denied instead of assuming "no sessions running";
//   - a restart is only marked accepted after BOTH schtasks /Create and /Run
//     succeeded, so a launch failure is reported synchronously (HTTP 502);
//   - a request is read with a hard byte limit and GET/POST capabilities are
//     restricted to loopback same-origin browser contexts. DSH Desktop's
//     dsh-app://app renderer reaches the Host through Electron's authenticated
//     forwarder, which strips Origin/Sec-Fetch-Site; an owner Peer supplied by
//     DSH's own webserver admission is accepted for that path.
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync,
  renameSync, rmSync, statSync, writeFileSync, appendFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const name = "dsh-oneclick-restart";
export const inject = ["webServer", "agents"];
export const PLUGIN = "dsh-oneclick-restart";
export const VERSION = "0.2.1";
export const ROUTE_STATUS = "/oneclick-restart/status";
export const ROUTE_TOKEN = "/oneclick-restart/token";
export const ROUTE_RESTART = "/oneclick-restart/restart";
export const TASK_NAME = "DSHOneClickRestart";

export const MAX_BODY_BYTES = 8192;
export const ACCEPT_TTL_MS = 45_000;
export const LOG_ROTATE_BYTES = 256 * 1024;
const LOG_TAIL_BYTES = 4096;
const LOG_TAIL_LINES = 14;

const LIB_DIR = dirname(fileURLToPath(import.meta.url));
const SCRIPT_SRC = join(LIB_DIR, "restart-app.ps1");
const SHELL_SRC = join(LIB_DIR, "restart-app.vbs");

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(JSON.stringify(payload));
}

/** Loopback only. A missing, malformed or non-local Host is rejected. */
export function isLoopbackHost(req) {
  const raw = req && req.headers ? req.headers.host : "";
  if (typeof raw !== "string") return false;
  const host = raw.trim();
  if (!host || host.length > 255) return false;
  if (!/^[A-Za-z0-9.\-:\[\]]+$/.test(host)) return false;
  let url;
  try {
    url = new URL("http://" + host);
  } catch {
    return false;
  }
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return false;
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return hostname === "localhost" || hostname === "localhost." ||
    hostname === "127.0.0.1" || hostname === "::1";
}

function sameHost(req, candidate) {
  const host = req && req.headers && typeof req.headers.host === "string"
    ? req.headers.host.trim().toLowerCase() : "";
  if (!host) return false;
  let url;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.host.toLowerCase() !== host) return false;
  return isLoopbackHost({ headers: { host: url.host } });
}

/**
 * DSH's webserver admits a required-auth route with a Peer. Electron's main
 * process injects its private desktop credential and DSH resolves it to this
 * owner principal; a browser or local attacker cannot obtain that Peer.
 */
function isAdmittedOwner(peer) {
  return !!(peer && peer.principal && peer.principal.kind === "owner");
}

/** Electron forwards dsh-app://app requests after validating their Origin. */
function isDesktopAppReferer(referer) {
  try {
    const url = new URL(referer);
    return url.protocol === "dsh-app:" && url.hostname === "app" && url.port === "" &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Browser evidence that a read request came from this very origin. */
export function isTrustedRead(req, peer) {
  const headers = (req && req.headers) || {};
  const origin = headers.origin;
  const site = headers["sec-fetch-site"];
  let sawEvidence = false;
  if (typeof origin === "string") {
    sawEvidence = true;
    if (!sameHost(req, origin)) return false;
  }
  if (typeof site === "string") {
    sawEvidence = true;
    const value = site.toLowerCase();
    if (value !== "same-origin" && value !== "none") return false;
  }
  if (sawEvidence) return true;
  const referer = headers.referer;
  if (typeof referer === "string" && referer) {
    if (sameHost(req, referer)) return true;
    // DSH Desktop forwards a dsh-app://app fetch to the loopback Host using
    // undici: Origin and Sec-Fetch-Site are removed, while Referer remains.
    return isAdmittedOwner(peer) && isDesktopAppReferer(referer);
  }
  // Electron can omit Referer. No Origin/Sec-Fetch-Site plus an authenticated
  // owner Peer is the same trusted state DSH's own API fence accepts.
  return isAdmittedOwner(peer);
}

/** A state-changing browser POST must carry an Origin equal to this host. */
export function isSameOriginWrite(req, peer) {
  const headers = (req && req.headers) || {};
  const origin = headers.origin;
  const site = headers["sec-fetch-site"];
  if (typeof origin === "string") {
    if (!origin || !sameHost(req, origin)) return false;
    if (typeof site === "string") {
      const value = site.toLowerCase();
      if (value !== "same-origin" && value !== "none") return false;
    }
    return true;
  }
  // Electron strips Origin and Sec-Fetch-Site from same-origin dsh-app POSTs
  // forwarded to the Host, so require DSH's admitted desktop owner Peer. The
  // restart route additionally requires the unguessable per-boot CSRF token,
  // sent in a custom (preflighted for any web origin) header.
  if (!isAdmittedOwner(peer)) return false;
  if (typeof site === "string") return false;
  const referer = headers.referer;
  if (typeof referer === "string" && referer && !isDesktopAppReferer(referer)) return false;
  return true;
}

function hasValidToken(req, expected) {
  const supplied = req && req.headers ? req.headers["x-oneclick-restart-token"] : "";
  if (typeof supplied !== "string" || supplied.length === 0) return false;
  const a = Buffer.from(supplied, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Read a JSON body with a hard byte cap and proper error/abort handling.
 * Never rejects: resolves { ok, body?, code? }.
 */
export function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolvePromise) => {
    let settled = false;
    let size = 0;
    const chunks = [];
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolvePromise(value);
    };
    const onData = (chunk) => {
      if (settled) return;
      let buf;
      try {
        buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      } catch {
        finish({ ok: false, code: "encoding" });
        return;
      }
      size += buf.length;
      if (size > limit) {
        chunks.length = 0;
        finish({ ok: false, code: "too-large" });
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled) return;
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (!text) {
        finish({ ok: true, body: {} });
        return;
      }
      try {
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          finish({ ok: false, code: "not-object" });
          return;
        }
        finish({ ok: true, body: parsed });
      } catch {
        finish({ ok: false, code: "parse" });
      }
    };
    const onError = () => finish({ ok: false, code: "aborted" });
    const onAborted = () => finish({ ok: false, code: "aborted" });
    try {
      req.on("data", onData);
      req.on("end", onEnd);
      req.on("error", onError);
      req.on("aborted", onAborted);
      if (typeof req.resume === "function") req.resume();
    } catch {
      finish({ ok: false, code: "aborted" });
    }
  });
}

/** The scheduled task command line contains no spaces when paths are chosen well. */
export function pickStateDir(env = process.env) {
  const home = env.USERPROFILE || env.HOME || "";
  const preferred = home ? join(home, ".dsh", "oneclick-restart") : "";
  if (preferred && !/\s/.test(preferred)) return { dir: preferred, fallback: false };
  const tmp = env.TEMP || env.TMP || "";
  const alt = tmp ? join(tmp, "dsh-oneclick-restart") : "";
  if (alt && !/\s/.test(alt)) return { dir: alt, fallback: true };
  return { dir: preferred || alt || ".", fallback: true };
}

export function buildTaskCommand(shellPath) {
  const inner = "wscript.exe //B " + (/\s/.test(shellPath) ? '"' + shellPath + '"' : shellPath);
  return ["/Create", "/TN", TASK_NAME, "/TR", inner, "/SC", "ONCE", "/ST", "23:59", "/F"];
}

export function localStamp(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return date.getFullYear() + "-" + p(date.getMonth() + 1) + "-" + p(date.getDate()) + " " +
    p(date.getHours()) + ":" + p(date.getMinutes()) + ":" + p(date.getSeconds()) + "." + p(date.getMilliseconds(), 3);
}

function sanitizeLine(value, max = 400) {
  return String(value == null ? "" : value).replace(/[\r\n]+/g, " ").slice(0, max);
}

export function apply(ctx, runtime = {}) {
  const token = randomBytes(24).toString("base64url");
  const bootId = randomBytes(8).toString("hex");
  const now = typeof runtime.now === "function" ? runtime.now : () => Date.now();
  const startedAt = now();
  const picked = pickStateDir();
  const dir = picked.dir;
  const logPath = join(dir, "restart.log");
  const resultPath = join(dir, "last-result.json");
  const scriptPath = join(dir, "restart-app.ps1");
  const shellPath = join(dir, "restart-app.vbs");
  const configPath = join(dir, "target.json");
  const launcherPath = join(dir, "launch.cmd"); // legacy v0.1 artifact, no longer used

  let accepted = null;
  let lastLaunch = null;
  let lastFailure = null;
  let setupError = null;

  const exe = process.execPath || "";
  const exeName = basename(exe).toLowerCase();
  const isHarnessExe = exeName === "deepseek harness.exe";
  // ELECTRON_RUN_AS_NODE means this process is the node host child; the
  // desktop main process is its parent and is what must be restarted.
  const isHostChild = isHarnessExe && !!process.env.ELECTRON_RUN_AS_NODE && process.ppid !== process.pid;
  const detectedTarget = isHarnessExe
    ? {
        mode: "desktop",
        pid: isHostChild ? process.ppid : process.pid,
        exe,
        workdir: dirname(exe),
        expectName: "DeepSeek Harness",
        args: [],
      }
    : {
        mode: "host",
        pid: process.pid,
        exe,
        workdir: process.cwd(),
        expectName: null,
        args: process.argv.slice(1),
      };
  // Test seam only: lets the real restarter be exercised against a fake target
  // without ever pointing it at the live DSH process.
  const target = runtime && runtime.target && typeof runtime.target === "object" ? runtime.target : detectedTarget;

  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(scriptPath, readFileSync(SCRIPT_SRC, "utf8"), "utf8");
    writeFileSync(shellPath, readFileSync(SHELL_SRC, "utf8"), "utf8");
  } catch (error) {
    setupError = "copy restart-app.ps1/.vbs failed: " + String((error && error.message) || error);
  }

  const logLine = (msg) => {
    try {
      const line = "[" + localStamp() + "] " + sanitizeLine(msg, 800) + "\r\n";
      try {
        if (existsSync(logPath) && statSync(logPath).size > LOG_ROTATE_BYTES) {
          const old = logPath + ".1";
          rmSync(old, { force: true });
          renameSync(logPath, old);
        }
      } catch { /* rotation is best effort */ }
      appendFileSync(logPath, line, "utf8");
    } catch { /* logging must never break the route */ }
  };

  const tailLog = () => {
    let fd;
    try {
      if (!existsSync(logPath)) return [];
      fd = openSync(logPath, "r");
      const size = fstatSync(fd).size;
      if (size <= 0) return [];
      const length = Math.min(size, LOG_TAIL_BYTES);
      const buffer = Buffer.alloc(length);
      readSync(fd, buffer, 0, length, size - length);
      let text = buffer.toString("utf8");
      // A tail cut can start in the middle of a UTF-8 sequence or a line.
      const firstBreak = text.indexOf("\n");
      if (length < size && firstBreak >= 0) text = text.slice(firstBreak + 1);
      text = text.replace(/^\uFEFF/, "").replace(/^\uFFFD+/, "");
      return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-LOG_TAIL_LINES)
        .map((l) => sanitizeLine(l, 360));
    } catch {
      return [];
    } finally {
      if (fd !== undefined) { try { closeSync(fd); } catch { /* ignore */ } }
    }
  };

  const readResult = () => {
    try {
      if (!existsSync(resultPath)) return null;
      if (statSync(resultPath).size > 32 * 1024) return null;
      const parsed = JSON.parse(readFileSync(resultPath, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      return {
        requestId: typeof parsed.requestId === "string" ? parsed.requestId.slice(0, 64) : "",
        phase: typeof parsed.phase === "string" ? parsed.phase.slice(0, 40) : "",
        detail: typeof parsed.detail === "string" ? parsed.detail.slice(0, 500) : "",
        ts: typeof parsed.ts === "number" && Number.isFinite(parsed.ts) ? parsed.ts : null,
        bootId: bootId,
      };
    } catch {
      return null;
    }
  };

  /** Fail closed: an unreadable registry must never look like "nothing running". */
  const readRunningAgents = () => {
    try {
      const registry = ctx.agents;
      if (!registry || typeof registry.list !== "function") {
        return { ok: false, ids: [], error: "agents registry unavailable" };
      }
      const raw = registry.list();
      let list = null;
      if (Array.isArray(raw)) list = raw;
      else if (raw && typeof raw[Symbol.iterator] === "function") list = Array.from(raw);
      if (!list) return { ok: false, ids: [], error: "agents.list() did not return a list" };
      const ids = [];
      for (const agent of list) {
        if (!agent || agent.status !== "running") continue;
        const id = agent.id !== undefined ? String(agent.id)
          : agent.session?.id !== undefined ? String(agent.session.id)
            : agent.sessionId !== undefined ? String(agent.sessionId) : "";
        if (id) ids.push(id.slice(0, 200));
      }
      ids.sort();
      return { ok: true, ids, error: null };
    } catch (error) {
      return { ok: false, ids: [], error: String((error && error.message) || error).slice(0, 300) };
    }
  };

  /** Reconcile an in-flight acceptance with the restarter result file and TTL. */
  const reconcileAccepted = () => {
    if (!accepted) return;
    const result = readResult();
    if (result && result.requestId === accepted.id && result.phase === "failed") {
      lastFailure = {
        code: "restarter-failed",
        message: result.detail || "重启脚本报告失败，旧实例未被替换。",
        detail: result.detail,
        at: now(),
      };
      logLine("restarter failed id=" + accepted.id + " detail=" + String(result.detail || "").slice(0, 200));
      accepted = null;
      return;
    }
    if (now() - accepted.at > ACCEPT_TTL_MS) {
      lastFailure = {
        code: "accepted-expired",
        message: "受理后 " + Math.round(ACCEPT_TTL_MS / 1000) + " 秒内旧实例仍未退出，本次受理已失效，可以重试。",
        at: now(),
      };
      logLine("accept expired id=" + accepted.id);
      accepted = null;
    }
  };

  const statusPayload = () => {
    reconcileAccepted();
    const agents = readRunningAgents();
    return {
      ok: true,
      plugin: PLUGIN,
      version: VERSION,
      bootId,
      startedAt,
      now: now(),
      pid: process.pid,
      electronHost: isHostChild,
      target: {
        mode: target.mode,
        pid: target.pid,
        exe: target.exe,
        workdir: target.workdir,
        expectName: target.expectName,
        args: target.args,
      },
      running: agents.ok ? agents.ids : [],
      runningCount: agents.ok ? agents.ids.length : 0,
      agentsOk: agents.ok,
      agentsError: agents.error,
      accepted,
      launch: lastLaunch,
      failure: lastFailure,
      lastResult: readResult(),
      stateDir: dir,
      stateDirFallback: picked.fallback,
      logTail: tailLog(),
      error: setupError,
      ttlMs: ACCEPT_TTL_MS,
    };
  };

  const defaultRunSchtasks = (args) => {
    try {
      const r = spawnSync("schtasks.exe", args, {
        windowsHide: true,
        encoding: "utf8",
        timeout: 15000,
      });
      const out = String(r.stdout || "").trim().slice(0, 260);
      const err = String(r.stderr || "").trim().slice(0, 260);
      const ok = !r.error && r.status === 0;
      return { ok, status: r.status, out, err, error: r.error ? String(r.error.message || r.error).slice(0, 260) : null };
    } catch (error) {
      return { ok: false, status: null, out: "", err: "", error: String((error && error.message) || error).slice(0, 260) };
    }
  };
  const runSchtasks = typeof runtime.runSchtasks === "function" ? runtime.runSchtasks : defaultRunSchtasks;

  const launchRestart = (requestId) => {
    const steps = [];
    if (setupError) {
      return { ok: false, status: null, detail: "restarter files unavailable: " + setupError, steps };
    }
    const config = {
      requestId,
      mode: target.mode,
      pid: target.pid,
      exe: target.exe,
      workdir: target.workdir,
      expectName: target.expectName,
      args: target.args,
      log: logPath,
      result: resultPath,
      task: TASK_NAME,
      delayMs: 1500,
    };
    try {
      writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
    } catch (error) {
      return { ok: false, status: null, detail: "write target.json failed: " + String((error && error.message) || error), steps };
    }
    const create = runSchtasks(buildTaskCommand(shellPath));
    steps.push({ name: "create", ok: create.ok, status: create.status, detail: sanitizeLine(create.error || create.err || create.out, 200) });
    if (!create.ok) {
      return { ok: false, status: create.status, detail: "创建计划任务失败：" + (create.error || create.err || "exit " + create.status), steps };
    }
    const run = runSchtasks(["/Run", "/TN", TASK_NAME]);
    steps.push({ name: "run", ok: run.ok, status: run.status, detail: sanitizeLine(run.error || run.err || run.out, 200) });
    if (!run.ok) {
      const cleanup = runSchtasks(["/Delete", "/TN", TASK_NAME, "/F"]);
      steps.push({ name: "cleanup", ok: cleanup.ok, status: cleanup.status, detail: sanitizeLine(cleanup.error || cleanup.err || cleanup.out, 160) });
      return { ok: false, status: run.status, detail: "启动计划任务失败：" + (run.error || run.err || "exit " + run.status), steps };
    }
    return { ok: true, status: run.status, detail: "计划任务已创建并触发", steps };
  };

  ctx.effect(() => ctx.webServer.register({
    kind: "exact",
    path: ROUTE_STATUS,
    handler: async (req, res, peer) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        sendJson(res, 405, { ok: false, code: "method", message: "GET only" });
        return;
      }
      if (!isLoopbackHost(req)) {
        sendJson(res, 403, { ok: false, code: "invalid-host", message: "拒绝非本机 Host 请求" });
        return;
      }
      if (!isTrustedRead(req, peer)) {
        sendJson(res, 403, { ok: false, code: "cross-origin", message: "拒绝跨站读取重启状态" });
        return;
      }
      sendJson(res, 200, statusPayload());
    },
  }), "oneclick-restart: status route");

  ctx.effect(() => ctx.webServer.register({
    kind: "exact",
    path: ROUTE_TOKEN,
    handler: async (req, res, peer) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        sendJson(res, 405, { ok: false, code: "method", message: "GET only" });
        return;
      }
      if (!isLoopbackHost(req)) {
        sendJson(res, 403, { ok: false, code: "invalid-host", message: "拒绝非本机 Host 请求" });
        return;
      }
      if (!isTrustedRead(req, peer)) {
        sendJson(res, 403, { ok: false, code: "cross-origin", message: "拒绝跨站读取 CSRF 能力" });
        return;
      }
      sendJson(res, 200, { ok: true, plugin: PLUGIN, token, bootId });
    },
  }), "oneclick-restart: token route");

  ctx.effect(() => ctx.webServer.register({
    kind: "exact",
    path: ROUTE_RESTART,
    handler: async (req, res, peer) => {
      if (req.method !== "POST") {
        sendJson(res, 405, { ok: false, code: "method", message: "POST only" });
        return;
      }
      if (!isLoopbackHost(req)) {
        sendJson(res, 403, { ok: false, code: "invalid-host", message: "拒绝非本机 Host 请求" });
        return;
      }
      if (!isSameOriginWrite(req, peer)) {
        logLine("deny origin host=" + sanitizeLine(req.headers && req.headers.host));
        sendJson(res, 403, { ok: false, code: "origin", message: "拒绝非同源写请求" });
        return;
      }
      const contentType = String((req.headers && req.headers["content-type"]) || "").split(";", 1)[0].trim().toLowerCase();
      if (contentType !== "application/json") {
        sendJson(res, 415, { ok: false, code: "content-type", message: "请求必须使用 application/json" });
        return;
      }
      if (!hasValidToken(req, token)) {
        logLine("deny csrf host=" + sanitizeLine(req.headers && req.headers.host));
        sendJson(res, 403, { ok: false, code: "csrf", message: "缺少或无效的 token" });
        return;
      }
      const read = await readBody(req);
      if (!read.ok) {
        const status = read.code === "too-large" ? 413 : 400;
        sendJson(res, status, {
          ok: false,
          code: "body",
          message: read.code === "too-large" ? "请求体过大" : read.code === "aborted" ? "请求被中断" : "body 不是合法的 JSON 对象",
        });
        return;
      }
      const body = read.body;
      reconcileAccepted();
      if (accepted) {
        sendJson(res, 202, { ok: true, replay: true, accepted, bootId });
        return;
      }
      if (body.confirm !== "RESTART") {
        logLine("deny confirm");
        sendJson(res, 400, {
          ok: false,
          code: "confirm",
          message: "需要二次确认：body.confirm 必须为 RESTART",
        });
        return;
      }
      const agents = readRunningAgents();
      if (!agents.ok) {
        logLine("deny agents-unavailable " + String(agents.error || "").slice(0, 160));
        sendJson(res, 503, {
          ok: false,
          code: "agents-unavailable",
          message: "无法确认当前运行中的对话，为安全起见已拒绝重启",
          detail: agents.error,
        });
        return;
      }
      const running = agents.ids;
      if (running.length > 0) {
        if (body.acknowledgeRunning !== true) {
          logLine("deny running-sessions running=" + running.join(",").slice(0, 200));
          sendJson(res, 400, {
            ok: false,
            code: "running-sessions",
            message: "当前有 " + running.length + " 个对话在运行，必须显式确认中断",
            running,
          });
          return;
        }
        const expected = Array.isArray(body.expectRunningIds)
          ? body.expectRunningIds.map((v) => String(v)).sort()
          : [];
        // One-way coverage: every session running now must have been seen and
        // acknowledged by the client. Sessions that finished meanwhile are fine.
        const seen = new Set(expected);
        const uncovered = running.filter((id) => !seen.has(id));
        if (uncovered.length > 0) {
          logLine("deny stale running=" + running.join(",").slice(0, 160) + " expected=" + expected.join(",").slice(0, 160));
          sendJson(res, 409, {
            ok: false,
            code: "stale",
            message: "运行中的对话已经变化，请刷新后重新确认",
            running,
          });
          return;
        }
      }
      const attemptId = randomBytes(6).toString("hex");
      const started = launchRestart(attemptId);
      lastLaunch = Object.assign({ at: now(), requestId: attemptId }, started);
      if (!started.ok) {
        lastFailure = { code: "launch-failed", message: started.detail || "系统计划任务启动失败", detail: started.detail, at: now() };
        logLine("launch-failed id=" + attemptId + " detail=" + String(started.detail || "").slice(0, 240));
        sendJson(res, 502, {
          ok: false,
          code: "launch-failed",
          message: started.detail || "系统计划任务启动失败，旧实例没有被关闭。",
          launch: lastLaunch,
          bootId,
        });
        return;
      }
      lastFailure = null;
      accepted = {
        id: attemptId,
        at: now(),
        bootId,
        target: { mode: target.mode, pid: target.pid, exe: target.exe },
        interrupted: running,
        task: TASK_NAME,
        scheduled: true,
        detail: started.detail,
      };
      logLine("accept id=" + accepted.id + " scheduled=true interrupted=" + running.join(",").slice(0, 200));
      sendJson(res, 202, { ok: true, accepted, bootId });
    },
  }), "oneclick-restart: restart route");
}

export const __test = {
  hasValidToken,
  sanitizeLine,
  buildTaskCommand,
  sameHost,
};
