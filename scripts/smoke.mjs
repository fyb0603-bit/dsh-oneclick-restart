/**
 * Smoke test for dsh-oneclick-restart on DSH 0.4.x:
 * loads the host half against a stub webServer/agents context and the client
 * half in a minimal browser sandbox, exercising all three routes without
 * touching the real scheduled task or the live DSH process.
 */
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const host = await import("../lib/index.js");

const checks = [];
const check = (name, fn) => checks.push({ name, fn });

const originalProfile = process.env.USERPROFILE;
const sandboxHome = mkdtempSync(join(tmpdir(), "oneclick-smoke-"));
process.env.USERPROFILE = sandboxHome;

const routes = new Map();
const disposers = [];
const schtasksCalls = [];
const agents = {
	list: () => [{ id: "s1", status: "running" }, { id: "s2", status: "idle" }],
};
const ctx = {
	effect: (fn) => {
		const dispose = fn();
		if (typeof dispose === "function") disposers.push(dispose);
		return dispose;
	},
	webServer: {
		register: (route) => {
			routes.set(route.path, route);
			return () => routes.delete(route.path);
		},
	},
	agents,
};

const ownerPeer = { principal: { kind: "owner" } };
const hostHeader = "127.0.0.1:59505";
const origin = "http://127.0.0.1:59505";

function callRoute(path, { method = "GET", headers = {}, body, peer } = {}) {
	const route = routes.get(path);
	assert.ok(route, `route ${path} was not registered`);
	const req = new EventEmitter();
	req.method = method;
	req.headers = { host: hostHeader, origin, "sec-fetch-site": "same-origin", ...headers };
	req.resume = () => {};
	setImmediate(() => {
		if (body !== undefined) {
			req.emit("data", Buffer.from(typeof body === "string" ? body : JSON.stringify(body), "utf8"));
		}
		req.emit("end");
	});
	const res = {
		status: 0,
		headers: null,
		body: "",
		writeHead(status, responseHeaders) {
			this.status = status;
			this.headers = responseHeaders;
		},
		end(chunk) {
			this.body = String(chunk || "");
		},
	};
	return route.handler(req, res, peer).then(() => ({
		status: res.status,
		json: res.body ? JSON.parse(res.body) : null,
	}));
}

host.apply(ctx, {
	runtime: true,
	target: { mode: "host", pid: 424242, exe: process.execPath, workdir: process.cwd(), expectName: null, args: [] },
	runSchtasks: (args) => {
		schtasksCalls.push(args);
		return { ok: true, status: 0, out: "", err: "", error: null };
	},
});

const tokenResponse = await callRoute(host.ROUTE_TOKEN, { headers: { origin: undefined, "sec-fetch-site": undefined }, peer: ownerPeer });
const bootToken = tokenResponse.json.token;
const postHeaders = {
	method: "POST",
	headers: { "content-type": "application/json", "x-oneclick-restart-token": bootToken },
};

check("registers the three exact routes on DSH 0.4 webServer", () => {
	for (const path of [host.ROUTE_STATUS, host.ROUTE_TOKEN, host.ROUTE_RESTART]) {
		assert.ok(routes.has(path), `missing route ${path}`);
		assert.equal(routes.get(path).kind, "exact");
	}
});

check("status and token routes answer same-origin reads", async () => {
	const status = await callRoute(host.ROUTE_STATUS);
	assert.equal(status.status, 200);
	assert.equal(status.json.ok, true);
	assert.equal(status.json.plugin, host.PLUGIN);
	assert.equal(status.json.version, "0.2.2");
	assert.equal(tokenResponse.status, 200);
	assert.equal(typeof bootToken, "string");
	assert.ok(bootToken.length >= 16);
	assert.equal(typeof tokenResponse.json.bootId, "string");
});

check("reads and writes reject cross-origin requests", async () => {
	const crossRead = await callRoute(host.ROUTE_STATUS, { headers: { origin: "http://evil.example" } });
	assert.equal(crossRead.status, 403);
	assert.equal(crossRead.json.code, "cross-origin");
	const noEvidence = await callRoute(host.ROUTE_TOKEN, { headers: { origin: undefined, "sec-fetch-site": undefined } });
	assert.equal(noEvidence.status, 403);
	const crossWrite = await callRoute(host.ROUTE_RESTART, { ...postHeaders, headers: { ...postHeaders.headers, origin: "http://evil.example" } });
	assert.equal(crossWrite.status, 403);
	assert.equal(crossWrite.json.code, "origin");
});

check("restart route validates method, content-type, token and confirm", async () => {
	const wrongMethod = await callRoute(host.ROUTE_RESTART);
	assert.equal(wrongMethod.status, 405);
	const wrongType = await callRoute(host.ROUTE_RESTART, { ...postHeaders, headers: { ...postHeaders.headers, "content-type": "text/plain" } });
	assert.equal(wrongType.status, 415);
	const noToken = await callRoute(host.ROUTE_RESTART, { ...postHeaders, headers: { ...postHeaders.headers, "x-oneclick-restart-token": "" } });
	assert.equal(noToken.status, 403);
	assert.equal(noToken.json.code, "csrf");
	const badConfirm = await callRoute(host.ROUTE_RESTART, { ...postHeaders, body: { confirm: "nope" } });
	assert.equal(badConfirm.status, 400);
	assert.equal(badConfirm.json.code, "confirm");
	assert.equal(schtasksCalls.length, 0, "no scheduled task may be touched before confirmation");
});

check("running sessions must be acknowledged and current", async () => {
	const running = await callRoute(host.ROUTE_RESTART, { ...postHeaders, body: { confirm: "RESTART" } });
	assert.equal(running.status, 400);
	assert.equal(running.json.code, "running-sessions");
	assert.deepEqual(running.json.running, ["s1"]);
	const stale = await callRoute(host.ROUTE_RESTART, { ...postHeaders, body: { confirm: "RESTART", acknowledgeRunning: true, expectRunningIds: [] } });
	assert.equal(stale.status, 409);
	assert.equal(stale.json.code, "stale");
	assert.equal(schtasksCalls.length, 0, "no scheduled task may be touched before acknowledgement matches");
});

check("an unreadable agents registry fails closed", async () => {
	const previous = agents.list;
	agents.list = () => {
		throw new Error("registry gone");
	};
	try {
		const denied = await callRoute(host.ROUTE_RESTART, { ...postHeaders, body: { confirm: "RESTART" } });
		assert.equal(denied.status, 503);
		assert.equal(denied.json.code, "agents-unavailable");
	} finally {
		agents.list = previous;
	}
});

check("confirmed restart launches the detached scheduled task", async () => {
	const accepted = await callRoute(host.ROUTE_RESTART, {
		...postHeaders,
		body: { confirm: "RESTART", acknowledgeRunning: true, expectRunningIds: ["s1"] },
	});
	assert.equal(accepted.status, 202);
	assert.equal(accepted.json.ok, true);
	assert.deepEqual(accepted.json.accepted.interrupted, ["s1"]);
	assert.equal(schtasksCalls.length, 2);
	assert.equal(schtasksCalls[0][0], "/Create");
	assert.equal(schtasksCalls[1].join(" "), `/Run /TN ${host.TASK_NAME}`);
});

check("client half loads on DSH 0.4 and registers the settings section", async () => {
	const clientPath = fileURLToPath(new URL("../lib/client.js", import.meta.url));
	let factory = null;
	const element = () => ({ id: "", textContent: "", setAttribute() {}, remove() {} });
	const sandbox = {
		window: {
			__ModuleLoader__: {
				load: (spec) => {
					assert.equal(spec.id, "dsh-oneclick-restart");
					factory = spec.factory;
				},
			},
			location: { origin },
			addEventListener() {},
			removeEventListener() {},
		},
		document: {
			getElementById: () => null,
			createElement: element,
			head: { appendChild() {} },
			documentElement: { appendChild() {} },
			addEventListener() {},
			removeEventListener() {},
		},
		navigator: { language: "zh-CN" },
		fetch: async () => ({ ok: false, status: 500, json: async () => ({}) }),
		setTimeout,
		clearTimeout,
		console,
	};
	sandbox.globalThis = sandbox;
	sandbox.window.document = sandbox.document;
	sandbox.window.navigator = sandbox.navigator;
	vm.createContext(sandbox);
	vm.runInContext(readFileSync(clientPath, "utf8"), sandbox, { filename: "client.js" });
	assert.ok(factory, "client factory never registered");
	const React = {
		createElement: () => null,
		Fragment: "Fragment",
		useRef: () => ({ current: null }),
		useState: (value) => [value, () => {}],
		useEffect: () => {},
		useMemo: (fn) => fn(),
		useCallback: (fn) => fn(),
	};
	const mod = factory((name) => {
		if (name === "react") return React;
		throw new Error(`unexpected require(${name})`);
	});
	assert.deepEqual(Array.from(mod.inject), ["slots"]);
	assert.equal(mod.PLUGIN, "dsh-oneclick-restart");
	const registered = [];
	mod.apply({
		slots: {
			inject: (_name, fn) => fn(),
			register: (descriptor, component) => {
				registered.push({ descriptor, component });
				return () => {};
			},
		},
	});
	assert.equal(registered.length, 1);
	assert.equal(registered[0].descriptor.name, "settings.section");
	assert.equal(registered[0].descriptor.id, "oneclick-restart");
	assert.equal(registered[0].descriptor.order, 260);
	assert.equal(registered[0].descriptor.label, "重启");
	assert.equal(typeof registered[0].component, "function");
});

let failed = 0;
for (const { name, fn } of checks) {
	try {
		await fn();
		process.stdout.write(`ok   ${name}\n`);
	} catch (error) {
		failed += 1;
		process.stdout.write(`FAIL ${name}\n     ${error instanceof Error ? error.message : String(error)}\n`);
	}
}
for (const dispose of disposers) {
	try {
		dispose();
	} catch {
		/* best effort */
	}
}
if (originalProfile === undefined) delete process.env.USERPROFILE;
else process.env.USERPROFILE = originalProfile;
try {
	rmSync(sandboxHome, { recursive: true, force: true });
} catch {
	/* temp dir cleanup is best effort */
}
process.stdout.write(`\n${String(checks.length - failed)}/${String(checks.length)} passed\n`);
if (failed > 0) process.exitCode = 1;
