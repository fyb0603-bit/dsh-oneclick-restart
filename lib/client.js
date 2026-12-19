window.__ModuleLoader__.load({
	id: "dsh-oneclick-restart",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		var React = require("react");
		var h = React.createElement;

		var PLUGIN = "dsh-oneclick-restart";
		var ROUTE_STATUS = "/oneclick-restart/status";
		var ROUTE_TOKEN = "/oneclick-restart/token";
		var ROUTE_RESTART = "/oneclick-restart/restart";
		var TOKEN_HEADER = "x-oneclick-restart-token";
	var UI_REV = "ui-2026-12-19b";
		var STYLE_ID = "dsh-oneclick-restart-style";

		var POLL_WAIT_MS = 750;
		var POLL_IDLE_MS = 5000;
		var SLOW_HINT_MS = 12000;
		var TIMEOUT_MS = 50000;

		var CSS = `
.dsh-ocr-card {
  --ocr-border: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.24));
  --ocr-border-strong: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.34));
  --ocr-text: var(--dsw-alias-label-primary, #1f2328);
  --ocr-text-2: var(--dsw-alias-label-secondary, var(--dsw-alias-label-tertiary, #6b7280));
  --ocr-text-3: var(--dsw-alias-label-tertiary, #8b93a1);
  --ocr-brand: var(--dsw-alias-brand-primary, #4d6bfe);
  --ocr-danger: var(--dsw-alias-state-error-primary, #e5484d);
  --ocr-warn: var(--dsw-alias-state-warn-primary, #d97706);
  --ocr-ok: var(--dsw-alias-state-success-primary, #2f9e6e);
  --ocr-surface: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-l2, rgba(128, 128, 128, 0.06)));
  --ocr-surface-strong: var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-l1, rgba(128, 128, 128, 0.09)));
  --ocr-on-color: var(--dsw-alias-label-on-color, #ffffff);
  box-sizing: border-box;
  width: 100%;
  max-width: 760px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 20px 16px;
  border: 1px solid var(--ocr-border);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-elevated, transparent));
  color: var(--ocr-text);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}
.dsh-ocr-card *, .dsh-ocr-card *::before, .dsh-ocr-card *::after { box-sizing: border-box; }
.dsh-ocr-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-ocr-head-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
.dsh-ocr-mark {
  width: 38px; height: 38px; flex: none; display: flex; align-items: center; justify-content: center;
  border-radius: 11px; color: var(--ocr-brand);
  background: rgba(77, 107, 254, 0.10);
  background: color-mix(in srgb, var(--ocr-brand) 11%, transparent);
}
.dsh-ocr-mark--busy svg { animation: dsh-ocr-spin 1.8s linear infinite; }
.dsh-ocr-title { margin: 0; font-size: 14.5px; line-height: 21px; font-weight: 650; letter-spacing: 0.01em; color: var(--ocr-text); }
.dsh-ocr-sub { margin: 1px 0 0; font-size: 12px; line-height: 18px; color: var(--ocr-text-2); }
.dsh-ocr-badge {
  display: inline-flex; align-items: center; gap: 6px; flex: none; margin-top: 3px;
  padding: 3px 9px 3px 8px; border-radius: 999px; border: 1px solid transparent;
  font-size: 11.5px; line-height: 17px; font-weight: 550; white-space: nowrap;
}
.dsh-ocr-badge-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.dsh-ocr-badge--neutral { color: var(--ocr-text-2); background: var(--ocr-surface); border-color: var(--ocr-border); }
.dsh-ocr-badge--ok { color: var(--ocr-ok); background: rgba(47, 158, 110, 0.10); background: color-mix(in srgb, var(--ocr-ok) 12%, transparent); }
.dsh-ocr-badge--info { color: var(--ocr-brand); background: rgba(77, 107, 254, 0.10); background: color-mix(in srgb, var(--ocr-brand) 12%, transparent); }
.dsh-ocr-badge--warn { color: var(--ocr-warn); background: rgba(217, 119, 6, 0.11); background: color-mix(in srgb, var(--ocr-warn) 13%, transparent); }
.dsh-ocr-badge--danger { color: var(--ocr-danger); background: rgba(229, 72, 77, 0.10); background: color-mix(in srgb, var(--ocr-danger) 12%, transparent); }
.dsh-ocr-badge--info .dsh-ocr-badge-dot { animation: dsh-ocr-pulse 1.4s ease-in-out infinite; }
.dsh-ocr-runtime { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: -4px; font-size: 12px; line-height: 18px; color: var(--ocr-text-2); }
.dsh-ocr-online { width: 6px; height: 6px; border-radius: 50%; background: var(--ocr-ok); box-shadow: 0 0 0 3px rgba(47, 158, 110, 0.13); margin-right: 1px; }
.dsh-ocr-sep { color: var(--ocr-text-3); }
.dsh-ocr-mono { font-family: ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, "Liberation Mono", monospace; font-size: 11.5px; }
.dsh-ocr-note { display: flex; align-items: flex-start; gap: 9px; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--ocr-border); background: var(--ocr-surface); font-size: 12.5px; line-height: 19px; color: var(--ocr-text); }
.dsh-ocr-note-icon { flex: none; display: flex; margin-top: 1px; color: var(--ocr-text-2); }
.dsh-ocr-note-body { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.dsh-ocr-note-title { font-weight: 600; }
.dsh-ocr-note-text { color: var(--ocr-text-2); font-size: 12px; line-height: 18px; }
.dsh-ocr-note--calm .dsh-ocr-note-icon { color: var(--ocr-ok); }
.dsh-ocr-note--warn { border-color: rgba(217, 119, 6, 0.30); background: rgba(217, 119, 6, 0.07); background: color-mix(in srgb, var(--ocr-warn) 8%, transparent); }
.dsh-ocr-note--warn .dsh-ocr-note-icon { color: var(--ocr-warn); }
.dsh-ocr-note--danger { border-color: rgba(229, 72, 77, 0.30); background: rgba(229, 72, 77, 0.06); background: color-mix(in srgb, var(--ocr-danger) 7%, transparent); }
.dsh-ocr-note--danger .dsh-ocr-note-icon { color: var(--ocr-danger); }
.dsh-ocr-chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 3px; }
.dsh-ocr-chip { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 7px; border-radius: 5px; background: var(--ocr-surface-strong); color: var(--ocr-text-2); font-size: 11px; line-height: 17px; }
.dsh-ocr-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-ocr-btn {
  appearance: none; -webkit-appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--ocr-border-strong);
  background: transparent; color: var(--ocr-text); font: inherit; font-size: 13px; line-height: 1; font-weight: 550;
  cursor: pointer; white-space: nowrap; user-select: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease, transform 0.06s ease;
}
.dsh-ocr-btn:hover:not(:disabled) { background: var(--ocr-surface); }
.dsh-ocr-btn:active:not(:disabled) { transform: translateY(1px); }
.dsh-ocr-btn:focus-visible { outline: 2px solid var(--ocr-brand); outline-offset: 2px; }
.dsh-ocr-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.dsh-ocr-btn--primary { color: var(--ocr-on-color); background: var(--ocr-brand); border-color: transparent; }
.dsh-ocr-btn--primary:hover:not(:disabled) { background: var(--ocr-brand); filter: brightness(1.07); }
.dsh-ocr-btn--danger { color: var(--ocr-on-color); background: var(--ocr-danger); border-color: transparent; }
.dsh-ocr-btn--danger:hover:not(:disabled) { background: var(--ocr-danger); filter: brightness(1.06); }
.dsh-ocr-btn--ghost { border-color: transparent; color: var(--ocr-text-2); padding: 0 10px; }
.dsh-ocr-btn--ghost:hover:not(:disabled) { color: var(--ocr-text); }
.dsh-ocr-btn-icon { display: inline-flex; flex: none; }
.dsh-ocr-btn-icon--spin svg { animation: dsh-ocr-spin 0.9s linear infinite; }
.dsh-ocr-confirm { display: flex; flex-direction: column; gap: 11px; padding: 13px 14px; border: 1px solid var(--ocr-border); border-radius: 11px; background: var(--ocr-surface); }
.dsh-ocr-confirm-head { display: flex; align-items: flex-start; gap: 10px; }
.dsh-ocr-confirm-icon { flex: none; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; margin-top: 1px; border-radius: 8px; color: var(--ocr-danger); background: rgba(229, 72, 77, 0.10); background: color-mix(in srgb, var(--ocr-danger) 11%, transparent); }
.dsh-ocr-confirm-title { font-size: 13.5px; line-height: 20px; font-weight: 650; color: var(--ocr-text); }
.dsh-ocr-confirm-text { margin: 2px 0 0; font-size: 12.5px; line-height: 19px; color: var(--ocr-text-2); }
.dsh-ocr-check { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 8px; background: rgba(229, 72, 77, 0.06); background: color-mix(in srgb, var(--ocr-danger) 7%, transparent); color: var(--ocr-text); font-size: 12.5px; line-height: 18px; cursor: pointer; }
.dsh-ocr-check input { margin: 2px 0 0; width: 14px; height: 14px; flex: none; accent-color: var(--ocr-danger); cursor: pointer; }
.dsh-ocr-check input:focus-visible { outline: 2px solid var(--ocr-brand); outline-offset: 2px; }
.dsh-ocr-check strong { font-weight: 650; }
.dsh-ocr-notice { padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(229, 72, 77, 0.26); background: rgba(229, 72, 77, 0.06); color: var(--ocr-danger); font-size: 12px; line-height: 18px; }
.dsh-ocr-progress-panel { display: flex; flex-direction: column; gap: 11px; padding: 14px; border-radius: 11px; border: 1px solid var(--ocr-border); background: var(--ocr-surface); }
.dsh-ocr-progress-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.dsh-ocr-progress-title { font-size: 13.5px; line-height: 20px; font-weight: 600; color: var(--ocr-text); }
.dsh-ocr-elapsed { flex: none; font-size: 11.5px; font-variant-numeric: tabular-nums; color: var(--ocr-text-2); }
.dsh-ocr-progress { height: 4px; border-radius: 999px; overflow: hidden; background: var(--ocr-surface-strong); position: relative; }
.dsh-ocr-progress-bar { position: absolute; top: 0; bottom: 0; left: 0; width: 38%; border-radius: 999px; background: var(--ocr-brand); animation: dsh-ocr-slide 1.25s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
.dsh-ocr-steps { display: flex; align-items: center; list-style: none; margin: 1px 0 0; padding: 0; }
.dsh-ocr-step { display: flex; align-items: center; gap: 6px; flex: 1 1 0; min-width: 0; font-size: 12px; line-height: 18px; color: var(--ocr-text-3); white-space: nowrap; transition: color 0.2s ease; }
.dsh-ocr-step:not(:last-child)::after { content: ""; flex: 1 1 auto; min-width: 8px; height: 1px; margin: 0 7px 0 3px; background: var(--ocr-border); }
.dsh-ocr-step--done { color: var(--ocr-text-2); }
.dsh-ocr-step--active { color: var(--ocr-text); font-weight: 600; }
.dsh-ocr-step--done:not(:last-child)::after { background: rgba(47, 158, 110, 0.45); }
.dsh-ocr-step-dot { width: 17px; height: 17px; flex: none; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; border: 1.5px solid var(--ocr-border-strong); color: transparent; }
.dsh-ocr-step--done .dsh-ocr-step-dot { border-color: transparent; color: var(--ocr-on-color); background: var(--ocr-ok); }
.dsh-ocr-step--active .dsh-ocr-step-dot { border-color: var(--ocr-brand); background: var(--ocr-brand); animation: dsh-ocr-ring 1.5s ease-out infinite; }
.dsh-ocr-step-pulse { width: 5px; height: 5px; border-radius: 50%; background: var(--ocr-on-color); }
.dsh-ocr-progress-note { margin: 0; font-size: 12px; line-height: 18px; color: var(--ocr-text-2); }
.dsh-ocr-slow { display: flex; align-items: flex-start; gap: 7px; padding: 8px 10px; border-radius: 8px; background: rgba(217, 119, 6, 0.08); background: color-mix(in srgb, var(--ocr-warn) 9%, transparent); color: var(--ocr-warn); font-size: 12px; line-height: 18px; }
.dsh-ocr-slow svg { flex: none; margin-top: 2px; }
.dsh-ocr-slow span { color: var(--ocr-text); }
.dsh-ocr-result { display: flex; align-items: flex-start; gap: 11px; padding: 13px 14px; border-radius: 11px; border: 1px solid var(--ocr-border); }
.dsh-ocr-result-icon { flex: none; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
.dsh-ocr-result-title { font-size: 13.5px; line-height: 20px; font-weight: 650; color: var(--ocr-text); }
.dsh-ocr-result-text { margin: 2px 0 0; font-size: 12.5px; line-height: 19px; color: var(--ocr-text-2); word-break: break-word; }
.dsh-ocr-result--success { border-color: rgba(47, 158, 110, 0.28); background: rgba(47, 158, 110, 0.07); background: color-mix(in srgb, var(--ocr-ok) 8%, transparent); }
.dsh-ocr-result--success .dsh-ocr-result-icon { color: var(--ocr-on-color); background: var(--ocr-ok); }
.dsh-ocr-result--error { border-color: rgba(229, 72, 77, 0.28); background: rgba(229, 72, 77, 0.06); background: color-mix(in srgb, var(--ocr-danger) 7%, transparent); }
.dsh-ocr-result--error .dsh-ocr-result-icon { color: var(--ocr-danger); background: rgba(229, 72, 77, 0.11); background: color-mix(in srgb, var(--ocr-danger) 12%, transparent); }
.dsh-ocr-loading { display: flex; align-items: center; gap: 10px; padding: 4px 0; color: var(--ocr-text-2); font-size: 12.5px; }
.dsh-ocr-spinner { width: 15px; height: 15px; flex: none; border-radius: 50%; border: 2px solid var(--ocr-border-strong); border-top-color: var(--ocr-brand); animation: dsh-ocr-spin 0.8s linear infinite; }
.dsh-ocr-details { border-top: 1px solid var(--ocr-border); padding-top: 11px; margin-top: 1px; }
.dsh-ocr-details summary { list-style: none; display: flex; align-items: center; gap: 6px; cursor: pointer; color: var(--ocr-text-2); font-size: 12px; line-height: 18px; border-radius: 4px; width: fit-content; user-select: none; }
.dsh-ocr-details summary::-webkit-details-marker { display: none; }
.dsh-ocr-details summary:hover { color: var(--ocr-text); }
.dsh-ocr-details summary:focus-visible { outline: 2px solid var(--ocr-brand); outline-offset: 3px; }
.dsh-ocr-chevron { display: inline-flex; transition: transform 0.15s ease; color: var(--ocr-text-3); }
.dsh-ocr-details[open] .dsh-ocr-chevron { transform: rotate(90deg); }
.dsh-ocr-summary-hint { color: var(--ocr-text-3); }
.dsh-ocr-diag { display: flex; flex-direction: column; gap: 10px; padding: 10px 2px 1px; }
.dsh-ocr-kv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 12px; margin: 0; font-size: 11.5px; line-height: 18px; }
.dsh-ocr-kv dt { color: var(--ocr-text-3); white-space: nowrap; }
.dsh-ocr-kv dd { margin: 0; color: var(--ocr-text-2); word-break: break-all; }
.dsh-ocr-diag-label { margin-bottom: 5px; font-size: 11.5px; line-height: 16px; color: var(--ocr-text-3); }
.dsh-ocr-log { margin: 0; padding: 9px 11px; max-height: 190px; overflow: auto; border-radius: 8px; border: 1px solid var(--ocr-border); background: var(--ocr-surface); color: var(--ocr-text-2); font-family: ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, "Liberation Mono", monospace; font-size: 11px; line-height: 17px; white-space: pre-wrap; word-break: break-word; }
.dsh-ocr-diag-empty { color: var(--ocr-text-3); font-size: 11.5px; line-height: 18px; }
@keyframes dsh-ocr-spin { to { transform: rotate(360deg); } }
@keyframes dsh-ocr-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes dsh-ocr-slide { 0% { left: -40%; } 100% { left: 100%; } }
@keyframes dsh-ocr-ring { 0% { box-shadow: 0 0 0 0 rgba(77, 107, 254, 0.38); } 70%, 100% { box-shadow: 0 0 0 5px rgba(77, 107, 254, 0); } }
@media (max-width: 520px) {
  .dsh-ocr-card { padding: 16px; }
  .dsh-ocr-step { font-size: 11px; gap: 4px; }
  .dsh-ocr-step:not(:last-child)::after { margin: 0 4px 0 1px; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-ocr-mark--busy svg, .dsh-ocr-badge--info .dsh-ocr-badge-dot, .dsh-ocr-btn-icon--spin svg, .dsh-ocr-spinner { animation: none; }
  .dsh-ocr-progress-bar { animation: none; left: 0; width: 100%; opacity: 0.55; }
  .dsh-ocr-step--active .dsh-ocr-step-dot { animation: none; }
  .dsh-ocr-btn, .dsh-ocr-chevron, .dsh-ocr-step { transition: none; }
}
`;

		function ensureStyles() {
			try {
				if (typeof document === "undefined") return;
				var el = document.getElementById(STYLE_ID);
				if (!el) {
					el = document.createElement("style");
					el.id = STYLE_ID;
					el.setAttribute("data-plugin", PLUGIN);
					(document.head || document.documentElement).appendChild(el);
				}
				if (el.textContent !== CSS) el.textContent = CSS;
			} catch (e) { /* styling is progressive enhancement */ }
		}

		function SvgIcon(props) {
			var size = props.size || 18;
			return h("svg", {
				width: size, height: size, viewBox: "0 0 24 24", fill: "none",
				stroke: "currentColor", strokeWidth: props.strokeWidth || 1.9,
				strokeLinecap: "round", strokeLinejoin: "round",
				"aria-hidden": "true", focusable: "false", className: props.className
			}, props.children);
		}
		function RotateIcon(props) {
			return h(SvgIcon, props, h("path", { d: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" }), h("path", { d: "M21 3v5h-5" }));
		}
		function CheckIcon(props) {
			return h(SvgIcon, Object.assign({ strokeWidth: 2.4 }, props), h("path", { d: "M20 6 9 17l-5-5" }));
		}
		function AlertIcon(props) {
			return h(SvgIcon, props, h("path", { d: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" }), h("path", { d: "M12 9v4" }), h("path", { d: "M12 17h.01" }));
		}
		function ChevronIcon(props) {
			return h(SvgIcon, Object.assign({ size: 14, strokeWidth: 2 }, props), h("path", { d: "m9 6 6 6-6 6" }));
		}
		function CheckCircleIcon(props) {
			return h(SvgIcon, props, h("circle", { cx: 12, cy: 12, r: 9 }), h("path", { d: "m8.5 12.2 2.4 2.4 4.6-4.9" }));
		}

		function messageOf(error) {
			if (!error) return "未知错误";
			if (typeof error === "string") return error;
			return String(error.message || error);
		}

		function readStatus() {
			return fetch(ROUTE_STATUS, { cache: "no-store", credentials: "same-origin" }).then(function (res) {
				return res.json().catch(function () { return null; }).then(function (json) {
					if (!res.ok) {
						throw new Error((json && json.message) || ("状态接口返回 HTTP " + res.status));
					}
					if (!json || typeof json !== "object") {
						throw new Error("状态接口返回了无法解析的内容");
					}
					return json;
				});
			});
		}

		function runningSignature(data) {
			if (!data || data.agentsOk !== true) return "";
			var list = Array.isArray(data.running) ? data.running : [];
			return list.slice().sort().join("|");
		}

		function initialState() {
			return {
				phase: "loading",
				data: null,
				error: null,
				notice: null,
				ack: false,
				ackSig: "",
				accepted: null,
				startedAt: null,
				doneElapsedMs: null,
				connectionLost: false
			};
		}

		function withState(state, patch) {
			var next = {};
			for (var k in state) next[k] = state[k];
			for (var k2 in patch) next[k2] = patch[k2];
			return next;
		}

		function reducer(state, action) {
			switch (action.type) {
				case "LOAD_OK": {
					var json = action.json;
					var at = action.at || Date.now();
					if (!json || json.plugin !== PLUGIN) {
						return withState(state, {
							data: json && typeof json === "object" ? json : state.data,
							phase: "error",
							error: { kind: "conflict", title: "重启服务不可用", message: "状态接口被其他插件占用或版本不匹配，已停止所有重启操作。" }
						});
					}
					if (state.phase === "waiting" && state.accepted) {
						if (json.bootId && state.accepted.bootId && json.bootId !== state.accepted.bootId) {
							var elapsed = Math.max(0, (typeof json.now === "number" ? json.now : at) - (state.startedAt || state.accepted.at || at));
							return withState(state, { data: json, phase: "done", doneElapsedMs: elapsed, error: null, notice: null, connectionLost: false, ack: false, ackSig: "" });
						}
						if (!json.accepted) {
							var failure = json.failure || {};
							return withState(state, {
								data: json, phase: "error", connectionLost: false, notice: null,
								error: { kind: "not-restarted", title: "重启没有完成", message: failure.message || "旧实例仍然在线，本次重启请求未能完成。可以查看诊断日志后重试。" }
							});
						}
						if (json.accepted.id !== state.accepted.id) {
							return withState(state, { data: json, phase: "waiting", accepted: json.accepted, startedAt: json.accepted.at || at, connectionLost: false });
						}
						return withState(state, { data: json, connectionLost: false });
					}
					if (state.phase === "done") {
						return withState(state, { data: json });
					}
					if (state.phase === "error" && state.error && state.error.kind === "timeout" && state.data && state.data.bootId && json.bootId && json.bootId !== state.data.bootId) {
						// The new instance came up after the client stopped waiting; a manual retry confirms it.
						var lateElapsed = Math.max(0, (typeof json.now === "number" ? json.now : at) - (state.startedAt || at));
						return withState(state, { data: json, phase: "done", doneElapsedMs: lateElapsed, error: null, notice: null, connectionLost: false, ack: false, ackSig: "" });
					}
					if (json.accepted && json.accepted.bootId === json.bootId &&
						(state.phase === "loading" || state.phase === "idle" || state.phase === "confirm" || state.phase === "sending" || state.phase === "error")) {
						return withState(state, { data: json, phase: "waiting", accepted: json.accepted, startedAt: json.accepted.at || at, error: null, notice: null, connectionLost: false, ack: false, ackSig: "" });
					}
					if (state.phase === "loading" || state.phase === "error") {
						return withState(state, { data: json, phase: "idle", error: null, notice: null, accepted: null, startedAt: null, doneElapsedMs: null, connectionLost: false, ack: false, ackSig: "" });
					}
					if (state.phase === "confirm") {
						var sig = runningSignature(json);
						var changed = state.ackSig && sig !== state.ackSig;
						return withState(state, {
							data: json, error: null,
							ack: changed ? false : state.ack,
							ackSig: changed ? "" : state.ackSig,
							notice: changed ? "运行中的对话发生了变化，请重新勾选确认。" : state.notice
						});
					}
					return withState(state, { data: json, error: null });
				}
				case "LOAD_FAIL":
					return withState(state, { phase: "error", notice: null, error: { kind: "load", title: "无法连接重启服务", message: "读取状态失败：" + (action.message || "未知错误") } });
				case "POLL_DISCONNECTED":
					if (state.phase !== "waiting") return state;
					return withState(state, { connectionLost: true });
				case "ARM": {
					if (state.phase !== "idle" && state.phase !== "done") return state;
					return withState(state, { phase: "confirm", ack: false, ackSig: "", notice: null, error: null, accepted: null, startedAt: null, doneElapsedMs: null, connectionLost: false });
				}
				case "NOTICE":
					if (state.phase !== "confirm") return state;
					return withState(state, { notice: action.message });
				case "CANCEL":
					if (state.phase !== "confirm") return state;
					return withState(state, { phase: "idle", ack: false, ackSig: "", notice: null });
				case "SET_ACK":
					return withState(state, { ack: !!action.checked, ackSig: action.checked ? (action.sig || "") : "" });
				case "SEND_START":
					if (state.phase !== "confirm") return state;
					return withState(state, { phase: "sending", notice: null, error: null, accepted: null, startedAt: null, doneElapsedMs: null, connectionLost: false });
				case "SEND_ACCEPTED": {
					var accepted = action.accepted;
					if (!accepted || !accepted.bootId) return state;
					return withState(state, { phase: "waiting", accepted: accepted, startedAt: accepted.at || action.at || Date.now(), notice: null, error: null, connectionLost: false, ack: false, ackSig: "", doneElapsedMs: null });
				}
				case "SEND_REJECTED":
					if (state.phase !== "sending" && state.phase !== "confirm") return state;
					return withState(state, {
						phase: "confirm", notice: action.message || "重启请求失败，请重试。", error: null, accepted: null, startedAt: null,
						ack: action.resetAck ? false : state.ack, ackSig: action.resetAck ? "" : state.ackSig
					});
				case "TIMEOUT":
					if (state.phase !== "waiting") return state;
					return withState(state, {
						phase: "error", notice: null, connectionLost: true,
						error: {
							kind: "timeout", title: "等待新实例超时",
							message: "未在 " + Math.round(TIMEOUT_MS / 1000) + " 秒内检测到新实例上线。如果 DSH 窗口已经重新打开，说明重启成功，此页面属于旧实例，请在新窗口继续。若窗口没有重新出现，可以点“重试检查”，或展开诊断信息查看日志。"
						}
					});
				default:
					return state;
			}
		}

		function formatSeconds(ms) {
			var seconds = Math.max(0, ms) / 1000;
			if (seconds < 10) return seconds.toFixed(1) + " 秒";
			return Math.round(seconds) + " 秒";
		}

		function targetLabel(target) {
			if (!target) return "目标进程未知";
			return (target.mode === "desktop" ? "桌面应用" : "Host 进程") + " · PID " + (target.pid != null ? target.pid : "—");
		}

		function badgeFor(state, data, running) {
			if (state.phase === "loading") return { tone: "neutral", label: "检查中" };
			if (state.phase === "error" || !data || data.plugin !== PLUGIN) return { tone: "danger", label: "需处理" };
			if (data.agentsOk !== true) return { tone: "danger", label: "无法检查对话" };
			if (state.phase === "idle") return running.length > 0 ? { tone: "warn", label: "对话运行中" } : { tone: "ok", label: "就绪" };
			if (state.phase === "confirm") return { tone: "warn", label: "等待确认" };
			if (state.phase === "sending") return { tone: "info", label: "正在提交" };
			if (state.phase === "waiting") return { tone: "info", label: "正在重启" };
			if (state.phase === "done") return { tone: "ok", label: "已完成" };
			return { tone: "neutral", label: "就绪" };
		}

		function Step(props) {
			return h("li", { className: "dsh-ocr-step dsh-ocr-step--" + props.status },
				h("span", { className: "dsh-ocr-step-dot", "aria-hidden": "true" },
					props.status === "done" ? h(CheckIcon, { size: 11, strokeWidth: 3 }) : props.status === "active" ? h("span", { className: "dsh-ocr-step-pulse" }) : null),
				h("span", null, props.label));
		}

		function OneClickRestartCard() {
			var hook = React.useReducer(reducer, undefined, initialState);
			var state = hook[0];
			var dispatch = hook[1];
			var clockHook = React.useState(Date.now());
			var clock = clockHook[0];
			var setClock = clockHook[1];
			var refreshHook = React.useState(false);
			var refreshing = refreshHook[0];
			var setRefreshing = refreshHook[1];
			var mountedRef = React.useRef(true);
			var lockRef = React.useRef(false);

			React.useEffect(function () {
				ensureStyles();
			}, []);

			React.useEffect(function () {
				mountedRef.current = true;
				readStatus().then(function (json) {
					if (mountedRef.current) dispatch({ type: "LOAD_OK", json: json, at: Date.now() });
				}).catch(function (error) {
					if (mountedRef.current) dispatch({ type: "LOAD_FAIL", message: messageOf(error) });
				});
				return function () { mountedRef.current = false; };
			}, []);

			var phase = state.phase;
			var acceptedId = state.accepted ? state.accepted.id : "";
			var pollActive = phase === "waiting" || phase === "idle" || phase === "confirm";

			React.useEffect(function () {
				if (!pollActive) return undefined;
				var cancelled = false;
				var timer = null;
				var period = phase === "waiting" ? POLL_WAIT_MS : POLL_IDLE_MS;
				function tick() {
					readStatus().then(function (json) {
						if (cancelled || !mountedRef.current) return;
						dispatch({ type: "LOAD_OK", json: json, at: Date.now() });
					}, function () {
						if (cancelled || !mountedRef.current) return;
						dispatch({ type: "POLL_DISCONNECTED", at: Date.now() });
					}).then(function () {
						if (!cancelled) timer = setTimeout(tick, period);
					});
				}
				timer = setTimeout(tick, period);
				return function () {
					cancelled = true;
					if (timer) clearTimeout(timer);
				};
			}, [pollActive, phase, acceptedId]);

			React.useEffect(function () {
				if (phase !== "waiting") return undefined;
				setClock(Date.now());
				var id = setInterval(function () { setClock(Date.now()); }, 200);
				return function () { clearInterval(id); };
			}, [phase, acceptedId, state.startedAt]);

			React.useEffect(function () {
				if (phase !== "waiting") return undefined;
				var started = state.startedAt || Date.now();
				var remaining = Math.max(0, TIMEOUT_MS - (Date.now() - started));
				var id = setTimeout(function () {
					if (mountedRef.current) dispatch({ type: "TIMEOUT", at: Date.now() });
				}, remaining);
				return function () { clearTimeout(id); };
			}, [phase, acceptedId, state.startedAt]);

			var data = state.data;
			var pluginOk = !!(data && data.plugin === PLUGIN);
			var running = data && Array.isArray(data.running) ? data.running : [];
			var agentsOk = !!(data && data.agentsOk === true);
			var target = data && data.target ? data.target : null;
			var badge = badgeFor(state, data, running);
			var busy = phase === "sending";
			var elapsedMs = phase === "waiting" ? Math.max(0, clock - (state.startedAt || clock)) : 0;

			function quietRefresh() {
				readStatus().then(function (json) {
					if (mountedRef.current) dispatch({ type: "LOAD_OK", json: json, at: Date.now() });
				}).catch(function () { /* keep current panel */ });
			}

			function onRefresh() {
				if (refreshing || busy || phase === "waiting") return;
				setRefreshing(true);
				readStatus().then(function (json) {
					if (mountedRef.current) dispatch({ type: "LOAD_OK", json: json, at: Date.now() });
				}).catch(function (error) {
					if (mountedRef.current) dispatch({ type: "LOAD_FAIL", message: messageOf(error) });
				}).then(function () {
					if (mountedRef.current) setRefreshing(false);
				});
			}

			function onArm() {
				if (!pluginOk || !agentsOk) return;
				lockRef.current = false;
				dispatch({ type: "ARM" });
				quietRefresh();
			}
			function onCancel() {
				lockRef.current = false;
				dispatch({ type: "CANCEL" });
			}
			function onAck(event) {
				dispatch({ type: "SET_ACK", checked: !!event.target.checked, sig: runningSignature(data) });
			}

			function onSubmit() {
				if (lockRef.current || busy || phase !== "confirm") return;
				if (data.agentsOk !== true) {
					dispatch({ type: "NOTICE", message: "无法确认运行中的对话，已禁止重启。请刷新状态后重试。" });
					return;
				}
				if (running.length > 0 && !state.ack) {
					dispatch({ type: "NOTICE", message: "请先勾选：我已知晓重启会中断这些正在运行的对话。" });
					return;
				}
				lockRef.current = true;
				var bootAtSend = data && data.bootId ? data.bootId : "";
				var capturedRunning = running.slice();
				dispatch({ type: "SEND_START" });

				(async function () {
					try {
						var tokenRes = await fetch(ROUTE_TOKEN, { cache: "no-store", credentials: "same-origin" });
						var tokenJson = null;
						try { tokenJson = await tokenRes.json(); } catch (e) { tokenJson = null; }
						if (!tokenRes.ok || !tokenJson || !tokenJson.token) {
							throw new Error((tokenJson && tokenJson.message) || ("获取安全令牌失败（HTTP " + tokenRes.status + "）"));
						}
						var res = await fetch(ROUTE_RESTART, {
							method: "POST",
							cache: "no-store",
							credentials: "same-origin",
							headers: { "content-type": "application/json", [TOKEN_HEADER]: tokenJson.token },
							body: JSON.stringify({
								confirm: "RESTART",
								acknowledgeRunning: capturedRunning.length > 0,
								expectRunningIds: capturedRunning
							})
						});
						var json = null;
						try { json = await res.json(); } catch (e) { json = null; }
						if (json && typeof json === "object") json._status = res.status;
						if (res.ok && json && json.ok && json.accepted) {
							if (mountedRef.current) dispatch({ type: "SEND_ACCEPTED", accepted: json.accepted, at: Date.now() });
							return;
						}
						if (json && json.code === "stale") {
							if (mountedRef.current) dispatch({ type: "SEND_REJECTED", resetAck: true, message: "运行中的对话有变化（出现了未确认的新对话）。列表已刷新，请重新确认。" });
							quietRefresh();
							return;
						}
						if (json && json.code === "running-sessions") {
							if (mountedRef.current) dispatch({ type: "SEND_REJECTED", resetAck: true, message: "刚刚出现了新的运行中对话。列表已刷新，请查看后重新确认。" });
							quietRefresh();
							return;
						}
						if (json && json.code === "csrf") {
							if (mountedRef.current) dispatch({ type: "SEND_REJECTED", message: "安全令牌已失效，请重新点击确认。" });
							return;
						}
						var detail = json && (json.message || json.code) ? (json.message || json.code) : ("服务返回 HTTP " + res.status);
						if (json && json.code === "launch-failed") {
							detail = "系统未能启动重启任务：" + detail + " 旧实例没有被关闭，可以检查诊断日志后重试。";
						}
						if (mountedRef.current) dispatch({ type: "SEND_REJECTED", message: detail });
					} catch (error) {
						// The POST may be cut off exactly when the old process exits.
						// Ask the server what it recorded before calling it a failure.
						var status = null;
						try { status = await readStatus(); } catch (e2) { status = null; }
						if (status && status.plugin === PLUGIN && status.bootId && bootAtSend) {
							if (status.bootId !== bootAtSend) {
								if (mountedRef.current) dispatch({ type: "SEND_ACCEPTED", accepted: { id: "observed-new-boot", bootId: bootAtSend, at: Date.now() }, at: Date.now() });
								return;
							}
							if (status.accepted && status.accepted.bootId === bootAtSend) {
								if (mountedRef.current) dispatch({ type: "SEND_ACCEPTED", accepted: status.accepted, at: Date.now() });
								return;
							}
						}
						if (mountedRef.current) dispatch({ type: "SEND_REJECTED", message: "请求没有完成，重启没有启动：" + messageOf(error) });
					} finally {
						lockRef.current = false;
					}
				})();
			}

			var children = [];

			// ── Header ──────────────────────────────────────────────
			var markBusy = phase === "sending" || phase === "waiting";
			children.push(h("div", { className: "dsh-ocr-head", key: "head" },
				h("div", { className: "dsh-ocr-head-main" },
					h("span", { className: "dsh-ocr-mark" + (markBusy ? " dsh-ocr-mark--busy" : "") }, h(RotateIcon, { size: 20 })),
					h("div", null,
						h("h3", { className: "dsh-ocr-title" }, "重启 DSH"),
						h("p", { className: "dsh-ocr-sub" }, "关闭当前实例并自动重新启动"))),
				h("span", { className: "dsh-ocr-badge dsh-ocr-badge--" + badge.tone },
					h("span", { className: "dsh-ocr-badge-dot" }), badge.label)));

			// ── Runtime meta (only when the route is really ours) ──
			if (pluginOk) {
				children.push(h("div", { className: "dsh-ocr-runtime", key: "runtime" },
					h("span", { className: "dsh-ocr-online", "aria-hidden": "true" }),
					h("span", null, phase === "waiting" && state.connectionLost ? "正在切换到新实例" : "重启服务在线"),
					h("span", { className: "dsh-ocr-sep", "aria-hidden": "true" }, "·"),
					h("span", null, targetLabel(target)),
					phase === "waiting" && state.connectionLost ? h("span", { className: "dsh-ocr-sep", "aria-hidden": "true" }, "·") : null,
					phase === "waiting" && state.connectionLost ? h("span", null, "旧连接已断开") : null));
			}

			// ── Loading ─────────────────────────────────────────────
			if (phase === "loading" && !data) {
				children.push(h("div", { className: "dsh-ocr-loading", role: "status", key: "loading" },
					h("span", { className: "dsh-ocr-spinner", "aria-hidden": "true" }), "正在读取重启服务状态…"));
			}

			// ── Route conflict / version mismatch ───────────────────
			if (data && !pluginOk) {
				children.push(h("div", { className: "dsh-ocr-result dsh-ocr-result--error", role: "alert", key: "conflict" },
					h("span", { className: "dsh-ocr-result-icon" }, h(AlertIcon, { size: 18 })),
					h("div", { className: "dsh-ocr-result-body" },
						h("div", { className: "dsh-ocr-result-title" }, "重启服务不可用"),
						h("p", { className: "dsh-ocr-result-text" }, "状态接口被其他插件占用，或后端与前端版本不匹配。为避免误操作，本卡片已停止所有重启动作。请检查插件加载情况后重启 DSH。"))));
			}

			// ── Agent registry summary (actionable states) ──────────
			if (pluginOk && (phase === "idle" || phase === "confirm" || phase === "sending")) {
				if (!agentsOk) {
					children.push(h("div", { className: "dsh-ocr-note dsh-ocr-note--danger", role: "status", key: "agents-danger" },
						h("span", { className: "dsh-ocr-note-icon" }, h(AlertIcon, { size: 17 })),
						h("div", { className: "dsh-ocr-note-body" },
							h("span", { className: "dsh-ocr-note-title" }, "无法读取运行中的对话"),
							h("span", { className: "dsh-ocr-note-text" }, "无法确认是否有任务正在执行，为避免误中断，重启已暂时禁用。请稍后刷新状态。"))));
				} else if (running.length > 0) {
					var chips = running.slice(0, 3).map(function (id, i) {
						return h("span", { className: "dsh-ocr-chip dsh-ocr-mono", key: "run-" + i, title: id }, id);
					});
					if (running.length > 3) chips.push(h("span", { className: "dsh-ocr-chip", key: "run-more" }, "+" + (running.length - 3)));
					children.push(h("div", { className: "dsh-ocr-note dsh-ocr-note--warn", role: "status", key: "running" },
						h("span", { className: "dsh-ocr-note-icon" }, h(AlertIcon, { size: 17 })),
						h("div", { className: "dsh-ocr-note-body" },
							h("span", { className: "dsh-ocr-note-title" }, "有 " + running.length + " 个对话正在运行"),
							h("span", { className: "dsh-ocr-note-text" }, "重启会中断这些对话；确认时需要单独勾选知晓。"),
							h("div", { className: "dsh-ocr-chips" }, chips))));
				} else {
					children.push(h("div", { className: "dsh-ocr-note dsh-ocr-note--calm", role: "status", key: "calm" },
						h("span", { className: "dsh-ocr-note-icon" }, h(CheckCircleIcon, { size: 17 })),
						h("div", { className: "dsh-ocr-note-body" },
							h("span", { className: "dsh-ocr-note-title" }, "当前没有正在运行的对话"),
							h("span", { className: "dsh-ocr-note-text" }, "重启不会中断进行中的回合；未发送的输入仍会丢失。"))));
				}
			}

			// ── Idle actions ────────────────────────────────────────
			if (pluginOk && phase === "idle") {
				children.push(h("div", { className: "dsh-ocr-actions", key: "idle-actions" },
					h("button", { type: "button", className: "dsh-ocr-btn dsh-ocr-btn--primary", "data-action": "arm", disabled: refreshing || !agentsOk, onClick: onArm },
						h("span", { className: "dsh-ocr-btn-icon" }, h(RotateIcon, { size: 15 })), "重启 DSH…"),
					h("button", { type: "button", className: "dsh-ocr-btn dsh-ocr-btn--ghost", "data-action": "refresh", disabled: refreshing, onClick: onRefresh, "aria-busy": refreshing },
						h("span", { className: "dsh-ocr-btn-icon" + (refreshing ? " dsh-ocr-btn-icon--spin" : "") }, h(RotateIcon, { size: 15 })), refreshing ? "刷新中…" : "刷新状态")));
			}

			// ── Confirm panel ───────────────────────────────────────
			if (pluginOk && (phase === "confirm" || phase === "sending")) {
				children.push(h("div", { className: "dsh-ocr-confirm", role: "group", "aria-label": "确认重启", "aria-busy": busy, key: "confirm" },
					h("div", { className: "dsh-ocr-confirm-head" },
						h("span", { className: "dsh-ocr-confirm-icon" }, h(AlertIcon, { size: 17 })),
						h("div", null,
							h("div", { className: "dsh-ocr-confirm-title" }, "确认重启 DSH？"),
							h("p", { className: "dsh-ocr-confirm-text" }, "窗口会关闭并自动重新打开，通常需要约 10–15 秒。未发送的输入和进行中的回合会丢失。"))),
					running.length > 0 ? h("label", { className: "dsh-ocr-check" },
						h("input", { type: "checkbox", checked: !!state.ack, onChange: onAck, disabled: busy }),
						h("span", null, "我已知晓：重启会中断 ", h("strong", null, running.length), " 个正在运行的对话")) : null,
					state.notice ? h("div", { className: "dsh-ocr-notice", role: "alert" }, state.notice) : null,
					h("div", { className: "dsh-ocr-actions" },
						h("button", { type: "button", className: "dsh-ocr-btn dsh-ocr-btn--danger", "data-action": "confirm", disabled: busy, onClick: onSubmit },
							busy ? h("span", { className: "dsh-ocr-btn-icon dsh-ocr-btn-icon--spin" }, h(RotateIcon, { size: 15 })) : null,
							busy ? "正在提交…" : "确认重启"),
						h("button", { type: "button", className: "dsh-ocr-btn", "data-action": "cancel", disabled: busy, onClick: onCancel }, "取消"))));
			}

			// ── Waiting / progress ──────────────────────────────────
			if (pluginOk && phase === "waiting") {
				var step2 = state.connectionLost ? "done" : "active";
				var step3 = state.connectionLost ? "active" : "pending";
				children.push(h("div", { className: "dsh-ocr-progress-panel", role: "status", "aria-live": "polite", key: "waiting" },
					h("div", { className: "dsh-ocr-progress-top" },
						h("div", { className: "dsh-ocr-progress-title" }, state.connectionLost ? "旧连接已断开，等待新实例上线" : "正在重启 DSH"),
						h("span", { className: "dsh-ocr-elapsed" }, "已等待 " + formatSeconds(elapsedMs))),
					h("div", { className: "dsh-ocr-progress", role: "progressbar", "aria-label": "重启进度", "aria-valuetext": state.connectionLost ? "等待新实例上线" : "正在关闭旧实例" },
						h("div", { className: "dsh-ocr-progress-bar" })),
					h("ol", { className: "dsh-ocr-steps", "aria-label": "重启步骤" },
						h(Step, { status: "done", label: "请求已受理" }),
						h(Step, { status: step2, label: "关闭旧实例" }),
						h(Step, { status: step3, label: "启动新实例" })),
					h("p", { className: "dsh-ocr-progress-note" }, state.connectionLost
						? "正在等待新实例接管服务。成功后会自动显示结果；若 DSH 窗口已重新打开，也可以直接在新窗口继续使用。"
						: "旧的 DSH 实例正在退出，随后会自动启动新实例。请保持此窗口打开。"),
					elapsedMs >= SLOW_HINT_MS ? h("div", { className: "dsh-ocr-slow", role: "status" },
						h(AlertIcon, { size: 14 }),
						h("span", null, "耗时比预期略长。通常约 10–15 秒完成；超过 " + Math.round(TIMEOUT_MS / 1000) + " 秒仍检测不到新实例时会自动停止等待并给出诊断。")) : null));
			}

			// ── Done ────────────────────────────────────────────────
			if (pluginOk && phase === "done") {
				children.push(h("div", { className: "dsh-ocr-result dsh-ocr-result--success", role: "status", key: "done" },
					h("span", { className: "dsh-ocr-result-icon" }, h(CheckIcon, { size: 16, strokeWidth: 2.6 })),
					h("div", { className: "dsh-ocr-result-body" },
						h("div", { className: "dsh-ocr-result-title" }, "重启完成"),
						h("p", { className: "dsh-ocr-result-text" }, "新实例已上线" + (state.doneElapsedMs != null ? "，用时 " + formatSeconds(state.doneElapsedMs) : "") + "。可以继续使用。"))));
				children.push(h("div", { className: "dsh-ocr-actions", key: "done-actions" },
					h("button", { type: "button", className: "dsh-ocr-btn dsh-ocr-btn--primary", "data-action": "arm", disabled: refreshing || !agentsOk, onClick: onArm },
						h("span", { className: "dsh-ocr-btn-icon" }, h(RotateIcon, { size: 15 })), "再次重启…"),
					h("button", { type: "button", className: "dsh-ocr-btn dsh-ocr-btn--ghost", "data-action": "refresh", disabled: refreshing, onClick: onRefresh, "aria-busy": refreshing },
						h("span", { className: "dsh-ocr-btn-icon" + (refreshing ? " dsh-ocr-btn-icon--spin" : "") }, h(RotateIcon, { size: 15 })), refreshing ? "刷新中…" : "刷新状态")));
			}

			// ── Error ───────────────────────────────────────────────
			if (phase === "error" && (pluginOk || !data)) {
				var err = state.error || { title: "重启服务异常", message: "发生未知错误，请刷新状态后重试。" };
				children.push(h("div", { className: "dsh-ocr-result dsh-ocr-result--error", role: "alert", key: "error" },
					h("span", { className: "dsh-ocr-result-icon" }, h(AlertIcon, { size: 18 })),
					h("div", { className: "dsh-ocr-result-body" },
						h("div", { className: "dsh-ocr-result-title" }, err.title || "重启服务异常"),
						h("p", { className: "dsh-ocr-result-text" }, err.message || "发生未知错误，请刷新状态后重试。"))));
				children.push(h("div", { className: "dsh-ocr-actions", key: "error-actions" },
					h("button", { type: "button", className: "dsh-ocr-btn dsh-ocr-btn--primary", "data-action": "retry", disabled: refreshing, onClick: onRefresh, "aria-busy": refreshing },
						h("span", { className: "dsh-ocr-btn-icon" + (refreshing ? " dsh-ocr-btn-icon--spin" : "") }, h(RotateIcon, { size: 15 })), refreshing ? "检查中…" : "重试检查")));
			}

			// ── Diagnostics ─────────────────────────────────────────
			if (pluginOk) {
				var rows = [];
				if (target) rows.push(["目标", targetLabel(target)]);
				if (target && target.exe) rows.push(["可执行文件", target.exe]);
				if (data.version) rows.push(["插件版本", "v" + data.version]);
				if (data.bootId) rows.push(["实例 bootId", data.bootId]);
				if (data.stateDir) rows.push(["状态目录", data.stateDir]);
				if (data.error) rows.push(["服务错误", String(data.error)]);
				var kv = [];
				for (var r = 0; r < rows.length; r++) {
					kv.push(h("dt", { key: "dt-" + r }, rows[r][0]));
					kv.push(h("dd", { className: /文件|目录/.test(rows[r][0]) ? "dsh-ocr-mono" : "", key: "dd-" + r }, rows[r][1]));
				}
				var logTail = Array.isArray(data.logTail) ? data.logTail : [];
				var diag = [h("dl", { className: "dsh-ocr-kv", key: "kv" }, kv)];
				if (logTail.length > 0) {
					diag.push(h("div", { key: "logs" },
						h("div", { className: "dsh-ocr-diag-label" }, "重启器日志 · 最近 " + logTail.length + " 行"),
						h("pre", { className: "dsh-ocr-log" }, logTail.join("\n"))));
				} else {
					diag.push(h("div", { className: "dsh-ocr-diag-empty", key: "nolog" }, "暂无重启器日志。发起重启后这里会记录执行过程。"));
				}
				children.push(h("details", { className: "dsh-ocr-details", key: "diag" },
					h("summary", null,
						h("span", { className: "dsh-ocr-chevron" }, h(ChevronIcon, {})),
						h("span", null, "诊断信息"),
						h("span", { className: "dsh-ocr-summary-hint" }, "运行信息与最近日志")),
					h("div", { className: "dsh-ocr-diag" }, diag)));
			}

			return h("div", {
				className: "dsh-ocr-card",
				"data-phase": phase,
				"data-plugin-version": data && data.version ? data.version : "",
				"data-ui-rev": UI_REV
			}, children);
		}

		var inject = ["slots"];
		function apply(ctx) {
			ensureStyles();
			ctx.slots.inject("settings.section", function () {
				return ctx.slots.register({
					name: "settings.section",
					id: "oneclick-restart",
					order: 260,
					label: "重启"
				}, function () { return h(OneClickRestartCard, {}); });
			});
		}

		exports.apply = apply;
		exports.inject = inject;
		exports.PLUGIN = PLUGIN;
		exports.__test = {
			reducer: reducer, initialState: initialState, runningSignature: runningSignature,
			TIMEOUT_MS: TIMEOUT_MS, SLOW_HINT_MS: SLOW_HINT_MS, POLL_WAIT_MS: POLL_WAIT_MS, POLL_IDLE_MS: POLL_IDLE_MS
		};
		return module.exports;
	}
});
