import { createContext as e, useCallback as t, useContext as n, useEffect as r, useMemo as i, useRef as a, useState as o } from "react";
import { GoogleGenAI as s, Type as c } from "@google/genai";
import { Fragment as l, jsx as u, jsxs as d } from "react/jsx-runtime";
import { Alert as f, Badge as p, Button as m, Card as h, Chip as g, Details as _, Divider as v, Field as y, Heading as b, Input as x, Range as S, Select as C, Surface as w, Textarea as T, Toggle as E } from "@shivashirsath/morphkit/react";
// src/lib/core/configStore.js
var D = [
	"gemini-3.5-flash-lite",
	"gemini-3.5-flash",
	"gemini-4-hydrogen",
	"gemini-2.5-flash"
], O = {
	apiKey: "",
	endpoint: "",
	models: D,
	enableWebSearch: !0,
	autoListen: !1,
	autoSpeak: !1,
	vadThreshold: .025,
	vadSilenceMs: 1100,
	vadMinSpeechMs: 260,
	preferredLanguage: "auto",
	confirmDestructive: !0,
	customInstructions: ""
}, k = "mk-assistant:v1:";
function A(e = "default") {
	return `${k}${String(e || "default").trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-") || "default"}`;
}
function j(e = {}, t = O) {
	let n = (Array.isArray(e.models) ? e.models : typeof e.models == "string" ? e.models.split(",").map((e) => e.trim()) : t.models).map((e) => String(e).trim()).filter(Boolean), r = (e, t, n, r) => {
		let i = Number(e);
		return Number.isFinite(i) ? Math.min(n, Math.max(t, i)) : r;
	};
	return {
		apiKey: typeof e.apiKey == "string" ? e.apiKey.trim() : t.apiKey,
		endpoint: typeof e.endpoint == "string" ? e.endpoint.trim() : t.endpoint,
		models: n.length ? n : [...D],
		enableWebSearch: typeof e.enableWebSearch == "boolean" ? e.enableWebSearch : t.enableWebSearch,
		autoListen: typeof e.autoListen == "boolean" ? e.autoListen : t.autoListen,
		autoSpeak: typeof e.autoSpeak == "boolean" ? e.autoSpeak : t.autoSpeak,
		vadThreshold: r(e.vadThreshold, .005, .2, t.vadThreshold),
		vadSilenceMs: r(e.vadSilenceMs, 400, 4e3, t.vadSilenceMs),
		vadMinSpeechMs: r(e.vadMinSpeechMs, 100, 2e3, t.vadMinSpeechMs),
		preferredLanguage: typeof e.preferredLanguage == "string" && e.preferredLanguage.trim() ? e.preferredLanguage.trim() : t.preferredLanguage,
		confirmDestructive: typeof e.confirmDestructive == "boolean" ? e.confirmDestructive : t.confirmDestructive,
		customInstructions: typeof e.customInstructions == "string" ? e.customInstructions : t.customInstructions
	};
}
function M() {
	try {
		if (typeof window < "u" && window.localStorage) return window.localStorage;
	} catch {
		return null;
	}
	return null;
}
function N(e, t = {}, n = M()) {
	let r = j(t, O);
	if (!n) return r;
	try {
		let t = n.getItem(A(e));
		if (!t) return r;
		let i = j(JSON.parse(t), r);
		return !i.apiKey && r.apiKey && (i.apiKey = r.apiKey), !i.endpoint && r.endpoint && (i.endpoint = r.endpoint), i;
	} catch {
		return r;
	}
}
function P(e, t, n = M()) {
	let r = j(t, O);
	if (n) try {
		n.setItem(A(e), JSON.stringify(r));
	} catch {}
	return r;
}
function F(e, t = M()) {
	if (t) try {
		t.removeItem(A(e));
	} catch {}
}
// src/lib/core/domBridge.js
var I = "a[href],button,input,select,textarea,summary,[role=\"button\"],[role=\"tab\"],[role=\"menuitem\"],[role=\"switch\"],[role=\"checkbox\"],[role=\"radio\"],[role=\"link\"],[data-assistant-target]", L = 0;
function R(e) {
	return !!e?.closest?.("[data-assistant-ignore=\"true\"]");
}
function z(e) {
	if (!e || R(e) || e.hidden || e.getAttribute?.("aria-hidden") === "true") return !1;
	let t = e;
	for (; t && t.nodeType === 1;) {
		if (t.hidden || t.getAttribute?.("aria-hidden") === "true") return !1;
		let e = t.style;
		if (e?.display === "none" || e?.visibility === "hidden") return !1;
		if (typeof window < "u" && window.getComputedStyle) {
			let e = window.getComputedStyle(t);
			if (e.display === "none" || e.visibility === "hidden") return !1;
		}
		t = t.parentElement;
	}
	return !0;
}
function B(e, t = 140) {
	let n = String(e || "").replace(/\s+/g, " ").trim();
	return n.length > t ? `${n.slice(0, t - 1)}…` : n;
}
function V(e) {
	let t = e.getAttribute?.("aria-label") || e.getAttribute?.("title") || e.getAttribute?.("placeholder");
	if (t) return B(t, 90);
	if (e.id && typeof document < "u") {
		let t = document.querySelector(`label[for="${CSS?.escape ? CSS.escape(e.id) : e.id}"]`);
		if (t && !R(t)) return B(t.textContent, 90);
	}
	let n = e.closest?.("label");
	if (n && !R(n)) {
		let e = n.cloneNode(!0);
		e.querySelectorAll?.("input, select, textarea").forEach((e) => e.remove());
		let t = B(e.textContent, 90);
		if (t) return t;
	}
	return B(e.textContent || e.value || e.name || e.id || "", 90);
}
function H(e) {
	let t = e.getAttribute("data-aid");
	return t || (L += 1, t = `aid-${L}`, e.setAttribute("data-aid", t)), t;
}
function ee(e = typeof document < "u" ? document.body : null) {
	if (!e || typeof document > "u") return {
		url: "",
		title: "",
		headings: [],
		controls: [],
		textSummary: ""
	};
	let t = [];
	e.querySelectorAll("h1, h2, h3").forEach((e) => {
		if (!z(e)) return;
		let n = B(e.textContent, 100);
		n && t.push({
			level: e.tagName.toLowerCase(),
			text: n
		});
	});
	let n = [];
	e.querySelectorAll(I).forEach((e) => {
		if (!z(e) || e.disabled || e.getAttribute("aria-disabled") === "true") return;
		let t = e.tagName.toLowerCase(), r = t === "input" ? (e.getAttribute("type") || "text").toLowerCase() : t, i = H(e), a = V(e), o = {
			aid: i,
			tag: t,
			type: r,
			role: e.getAttribute("role") || void 0,
			label: a
		};
		e.name && (o.name = e.name), e.id && (o.id = e.id), t === "a" && e.getAttribute("href") && (o.href = e.getAttribute("href")), e.getAttribute("aria-pressed") != null && (o.pressed = e.getAttribute("aria-pressed") === "true"), e.getAttribute("aria-checked") != null && (o.checked = e.getAttribute("aria-checked") === "true"), e.getAttribute("aria-selected") != null && (o.selected = e.getAttribute("aria-selected") === "true"), r === "checkbox" || r === "radio" ? (o.checked = !!e.checked, o.value = e.value) : t === "input" || t === "textarea" ? o.value = r === "password" ? e.value ? "••••" : "" : B(e.value, 120) : t === "select" && (o.value = e.value, o.options = Array.from(e.options || []).slice(0, 25).map((e) => ({
			value: e.value,
			label: B(e.textContent, 60)
		}))), n.push(o);
	});
	let r = [];
	return e.querySelectorAll("[role=\"alert\"], [role=\"status\"], .mk-alert").forEach((e) => {
		if (!z(e)) return;
		let t = B(e.textContent, 160);
		t && r.push(t);
	}), {
		url: typeof window < "u" ? window.location.href : "",
		title: document.title || "",
		headings: t.slice(0, 20),
		alerts: r.slice(0, 10),
		controls: n.slice(0, 120)
	};
}
function U({ aid: e, selector: t, label: n } = {}, r = typeof document < "u" ? document.body : null) {
	if (!r || typeof document > "u") return null;
	if (e) {
		let t = r.querySelector(`[data-aid="${CSS?.escape ? CSS.escape(e) : e}"]`);
		if (t && !R(t)) return t;
	}
	if (t) try {
		let e = r.querySelectorAll(t);
		for (let t of e) if (z(t)) return t;
	} catch {}
	let i = B(n || t || "", 120).toLowerCase();
	if (!i) return null;
	let a = Array.from(r.querySelectorAll(I)).filter(z), o = null;
	for (let e of a) {
		let t = V(e).toLowerCase(), n = String(e.value || "").toLowerCase();
		if (t === i || n === i) return e;
		!o && (t.includes(i) || n.includes(i)) && (o = e);
	}
	return o;
}
function te(e, t, n) {
	let r = Object.getPrototypeOf(e), i = Object.getOwnPropertyDescriptor(r, t);
	i?.set ? i.set.call(e, n) : e[t] = n;
}
function ne(e) {
	let t = U(e);
	return t ? t.disabled || t.getAttribute?.("aria-disabled") === "true" ? { error: `Element "${V(t)}" is disabled.` } : (t.scrollIntoView?.({
		block: "nearest",
		behavior: "smooth"
	}), t.focus?.(), t.click(), {
		ok: !0,
		clicked: V(t),
		aid: H(t)
	}) : { error: `Element not found (${JSON.stringify(e)})` };
}
function re({ aid: e, selector: t, label: n, value: r, checked: i }) {
	let a = U({
		aid: e,
		selector: t,
		label: n
	});
	if (!a) return { error: `Input element not found (${e || t || n || ""})` };
	let o = a.tagName.toLowerCase(), s = o === "input" ? (a.getAttribute("type") || "text").toLowerCase() : o;
	if (a.focus?.(), s === "checkbox" || s === "radio") {
		let e = typeof i == "boolean" ? i : String(r).toLowerCase() !== "false";
		return !!a.checked !== e && a.click(), {
			ok: !0,
			aid: H(a),
			label: V(a),
			checked: !!a.checked
		};
	}
	if (o === "select") {
		let e = String(r ?? ""), t = Array.from(a.options || []).find((t) => t.value === e || t.textContent.trim().toLowerCase() === e.trim().toLowerCase());
		return t ? (te(a, "value", t.value), a.dispatchEvent(new Event("input", { bubbles: !0 })), a.dispatchEvent(new Event("change", { bubbles: !0 })), {
			ok: !0,
			aid: H(a),
			label: V(a),
			value: t.value
		}) : { error: `Option "${e}" not found in select "${V(a)}". Available: ${Array.from(a.options || []).map((e) => e.textContent.trim()).join(", ")}` };
	}
	return o === "input" || o === "textarea" ? (te(a, "value", String(r ?? "")), a.dispatchEvent(new Event("input", { bubbles: !0 })), a.dispatchEvent(new Event("change", { bubbles: !0 })), {
		ok: !0,
		aid: H(a),
		label: V(a),
		value: a.value
	}) : a.isContentEditable ? (a.textContent = String(r ?? ""), a.dispatchEvent(new Event("input", { bubbles: !0 })), {
		ok: !0,
		aid: H(a),
		label: V(a),
		value: a.textContent
	}) : { error: `Element "${V(a)}" (${o}) is not editable.` };
}
function ie({ direction: e = "down", amount: t = 450, aid: n, selector: r, label: i } = {}) {
	if (typeof window > "u") return { error: "Window unavailable." };
	if (n || r || i) {
		let e = U({
			aid: n,
			selector: r,
			label: i
		});
		return e ? (e.scrollIntoView?.({
			block: "center",
			behavior: "smooth"
		}), {
			ok: !0,
			scrolledTo: V(e)
		}) : { error: "Scroll target not found." };
	}
	return e === "top" ? window.scrollTo({
		top: 0,
		behavior: "smooth"
	}) : e === "bottom" ? window.scrollTo({
		top: document.documentElement.scrollHeight,
		behavior: "smooth"
	}) : e === "up" ? window.scrollBy({
		top: -Math.abs(t),
		behavior: "smooth"
	}) : window.scrollBy({
		top: Math.abs(t),
		behavior: "smooth"
	}), {
		ok: !0,
		direction: e
	};
}
function ae({ url: e } = {}) {
	if (typeof window > "u" || !e) return { error: "Target URL/path is required." };
	let t = String(e).trim();
	return t.startsWith("#") ? (window.location.hash = t, {
		ok: !0,
		url: window.location.href
	}) : t.startsWith("/") ? (window.history.pushState({}, "", t), window.dispatchEvent(new PopStateEvent("popstate")), {
		ok: !0,
		url: window.location.href
	}) : (window.location.assign(t), {
		ok: !0,
		url: t
	});
}
function oe({ selector: e, maxChars: t = 3500 } = {}) {
	if (typeof document > "u") return { text: "" };
	let n = e ? document.querySelector(e) : document.body;
	if (!n || R(n)) return { error: "Target content node not found." };
	let r = n.cloneNode(!0);
	return r.querySelectorAll?.("[data-assistant-ignore=\"true\"], script, style").forEach((e) => e.remove()), { text: B(r.textContent, t) };
}
function W({ enableWebSearch: e = !0 } = {}) {
	let t = [
		{
			name: "get_project_snapshot",
			description: "Inspect the current application UI: URL, headings, alerts, interactive controls (with aid handles), and registered app state.",
			parameters: {
				type: c.OBJECT,
				properties: {}
			}
		},
		{
			name: "click_element",
			description: "Click a button, tab, link, checkbox, toggle, or menu item in the current project UI.",
			parameters: {
				type: c.OBJECT,
				properties: {
					aid: {
						type: c.STRING,
						description: "Element aid from get_project_snapshot (preferred)."
					},
					label: {
						type: c.STRING,
						description: "Visible text or aria-label of the control."
					},
					selector: {
						type: c.STRING,
						description: "Optional CSS selector if aid/label unavailable."
					}
				}
			}
		},
		{
			name: "set_input_value",
			description: "Set the value of an input, textarea, select dropdown, range slider, checkbox, or radio button.",
			parameters: {
				type: c.OBJECT,
				properties: {
					aid: {
						type: c.STRING,
						description: "Control aid from get_project_snapshot."
					},
					label: {
						type: c.STRING,
						description: "Control label or placeholder."
					},
					selector: {
						type: c.STRING,
						description: "Optional CSS selector."
					},
					value: {
						type: c.STRING,
						description: "Value or option label to set."
					},
					checked: {
						type: c.BOOLEAN,
						description: "For checkboxes or radios."
					}
				}
			}
		},
		{
			name: "scroll_page",
			description: "Scroll the page or bring a specific UI element into view.",
			parameters: {
				type: c.OBJECT,
				properties: {
					direction: {
						type: c.STRING,
						description: "top | bottom | up | down"
					},
					amount: {
						type: c.NUMBER,
						description: "Pixels to scroll when direction is up/down."
					},
					aid: {
						type: c.STRING,
						description: "Optional element aid to scroll into view."
					},
					label: {
						type: c.STRING,
						description: "Optional element label to scroll into view."
					}
				}
			}
		},
		{
			name: "navigate_to",
			description: "Navigate to a route path (e.g. /settings), hash (#admin), or URL.",
			parameters: {
				type: c.OBJECT,
				properties: { url: {
					type: c.STRING,
					description: "Path, hash, or URL to navigate to."
				} },
				required: ["url"]
			}
		},
		{
			name: "read_page_content",
			description: "Read visible text content from the current page or a specific CSS selector.",
			parameters: {
				type: c.OBJECT,
				properties: { selector: {
					type: c.STRING,
					description: "Optional CSS selector to read."
				} }
			}
		}
	];
	return e && t.push({
		name: "web_search",
		description: "Search the live web using Google Search for external facts, documentation, news, or information not present in the app.",
		parameters: {
			type: c.OBJECT,
			properties: { query: {
				type: c.STRING,
				description: "Search query."
			} },
			required: ["query"]
		}
	}), t;
}
// src/lib/core/geminiClient.js
var G = 8, K = class extends Error {
	constructor(e, { kind: t = "failed", status: n = 500, tried: r = [] } = {}) {
		super(e), this.name = "AssistantAIError", this.kind = t, this.status = n, this.tried = r;
	}
};
function se(e) {
	let t = String(e?.message || e || ""), n = e?.status || e?.code || (/\b429\b/.test(t) ? 429 : /\b(401|403)\b/.test(t) ? 403 : /\b(500|503|504)\b/.test(t) ? 503 : 500);
	return /API key not valid|API_KEY_INVALID|permission denied|401|403/i.test(t) ? {
		kind: "auth",
		status: n
	} : n === 429 || /quota|rate limit|resource_exhausted/i.test(t) ? {
		kind: "quota",
		status: 429
	} : [
		500,
		503,
		504
	].includes(n) || /overloaded|unavailable|timeout/i.test(t) ? {
		kind: "busy",
		status: n
	} : {
		kind: "failed",
		status: n
	};
}
async function q({ models: e = D, onModel: t }, n) {
	let r = (e && e.length ? e : D).filter(Boolean), i = [], a;
	for (let e of r) {
		t?.(e);
		try {
			return {
				result: await n(e),
				model: e,
				tried: i
			};
		} catch (t) {
			let { kind: n, status: r } = se(t);
			if (i.push({
				model: e,
				kind: n,
				message: t?.message || String(t)
			}), a = new K(t?.message || String(t), {
				kind: n,
				status: r,
				tried: i
			}), n === "auth") break;
		}
	}
	throw a || new K("No Gemini models configured.", {
		kind: "setup",
		tried: i
	});
}
async function ce({ apiKey: e, endpoint: t, models: n, query: r, signal: i }) {
	if (!r || !String(r).trim()) return {
		answer: "Empty search query.",
		citations: []
	};
	if (t && !e) {
		let e = await fetch(t, {
			method: "POST",
			signal: i,
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				mode: "web_search",
				query: r
			})
		});
		if (!e.ok) throw new K(`Proxy web_search failed: HTTP ${e.status}`, { status: e.status });
		return await e.json();
	}
	if (!e) throw new K("Gemini API key is missing. Add it in Project / Admin Settings.", {
		kind: "setup",
		status: 401
	});
	let a = new s({ apiKey: e }), { result: o, model: c } = await q({ models: n }, async (e) => await a.models.generateContent({
		model: e,
		contents: [{
			role: "user",
			parts: [{ text: String(r) }]
		}],
		config: {
			systemInstruction: "You are a concise web research helper. Answer accurately using Google Search grounding with key facts and dates.",
			tools: [{ googleSearch: {} }]
		}
	})), l = o?.candidates?.[0]?.groundingMetadata?.groundingChunks || [], u = /* @__PURE__ */ new Set(), d = [];
	for (let e of l) {
		let t = e?.web?.uri;
		t && !u.has(t) && (u.add(t), d.push({
			title: e?.web?.title || t,
			url: t
		}));
	}
	return {
		answer: o?.text || "No grounded search answer returned.",
		citations: d,
		model: c
	};
}
function le({ projectName: e = "React Application", projectDescription: t = "", customInstructions: n = "", preferredLanguage: r = "auto", enableWebSearch: i = !0, projectContext: a = {} }) {
	let o = r && r !== "auto" ? `Always reply in language "${r}" unless the user explicitly asks for another language.` : "Detect the user’s language automatically (from their text or spoken audio in any language) and always reply in that same language.";
	return [
		`You are an intelligent embedded AI controller inside the web application "${e}".`,
		t ? `Project description: ${t}` : "",
		"Capabilities:",
		"- Understand both project-specific requests (UI navigation, clicking, filling forms, changing themes/settings, triggering registered app actions) and general/real-time questions.",
		"- Call \"get_project_snapshot\" whenever you need to see what is currently on screen or verify what changed after an action.",
		"- Use DOM tools (\"click_element\", \"set_input_value\", \"scroll_page\", \"navigate_to\", \"read_page_content\") and any project-registered custom action tools to perform actions directly in the app.",
		i ? "- Use \"web_search\" when the user asks about live facts, documentation, external news, or anything outside the current app." : "",
		"- Be action-oriented: execute the requested project actions rather than just explaining how the user could click them manually.",
		"- Never invent actions or claim an action succeeded if a tool returned an error.",
		`- ${o}`,
		"- Keep final responses clear, helpful, and concise.",
		Object.keys(a || {}).length ? `Current project state JSON:
${JSON.stringify(a, null, 2)}` : "",
		n ? `Project-specific instructions:
${n}` : ""
	].filter(Boolean).join("\n");
}
function ue(e = [], t = []) {
	let n = [];
	for (let t of e) t && t.text && n.push({
		role: t.role === "assistant" ? "model" : "user",
		parts: [{ text: t.text }]
	});
	return n.push({
		role: "user",
		parts: t
	}), n;
}
async function de({ settings: e, projectMeta: t = {}, projectContext: n = {}, history: r = [], userParts: i, functionDeclarations: a = [], executeTool: o, signal: c, onStatus: l, onToolCall: u }) {
	let { apiKey: d, endpoint: f, models: p, enableWebSearch: m, preferredLanguage: h, customInstructions: g } = e || {};
	if (f && !d) {
		l?.("Contacting project AI endpoint...");
		let e = await fetch(f, {
			method: "POST",
			signal: c,
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				mode: "turn",
				history: r,
				userParts: i,
				projectMeta: t,
				projectContext: n,
				functionDeclarations: a
			})
		});
		if (!e.ok) throw new K(`AI endpoint error: HTTP ${e.status}`, { status: e.status });
		return await e.json();
	}
	if (!d) throw new K("Gemini API key is not configured for this project. Open Admin / Assistant Settings to add one.", {
		kind: "setup",
		status: 401
	});
	let _ = new s({ apiKey: d }), v = le({
		projectName: t.name,
		projectDescription: t.description,
		customInstructions: g,
		preferredLanguage: h,
		enableWebSearch: m,
		projectContext: n
	}), y = ue(r, i), b = [], x = [], S = /* @__PURE__ */ new Set(), C = p?.[0] || D[0];
	for (let e = 0; e < G; e += 1) {
		if (c?.aborted) throw new DOMException("Aborted", "AbortError");
		let { result: t, model: n } = await q({
			models: p,
			onModel: (t) => l?.(e === 0 ? `Thinking (${t})...` : `Continuing (${t})...`)
		}, async (e) => await _.models.generateContent({
			model: e,
			contents: y,
			config: {
				systemInstruction: v,
				tools: a.length ? [{ functionDeclarations: a }] : void 0
			}
		}));
		C = n;
		let r = t?.functionCalls;
		if (!r || r.length === 0) return {
			text: t?.text || "Done.",
			model: C,
			toolRuns: b,
			citations: x
		};
		let i = t?.candidates?.[0]?.content;
		i && y.push(i);
		let s = [];
		for (let e of r) {
			let t = e.name, n = e.args || {};
			l?.(`Running ${t}...`), u?.({
				name: t,
				args: n,
				status: "running"
			});
			let r;
			try {
				if (r = await o(t, n), t === "web_search" && Array.isArray(r?.citations)) for (let e of r.citations) e?.url && !S.has(e.url) && (S.add(e.url), x.push(e));
				b.push({
					name: t,
					args: n,
					result: r,
					ok: !r?.error
				}), u?.({
					name: t,
					args: n,
					result: r,
					status: r?.error ? "error" : "done"
				});
			} catch (e) {
				r = { error: e?.message || String(e) }, b.push({
					name: t,
					args: n,
					result: r,
					ok: !1
				}), u?.({
					name: t,
					args: n,
					result: r,
					status: "error"
				});
			}
			s.push({ functionResponse: {
				name: t,
				id: e.id,
				response: typeof r == "object" && r ? r : { result: r }
			} });
		}
		y.push({
			role: "user",
			parts: s
		});
	}
	return {
		text: "Completed the maximum number of tool steps for this request.",
		model: C,
		toolRuns: b,
		citations: x
	};
}
// src/lib/voice/vadEngine.js
var J = 16e3, Y = 420, fe = 28e3;
function X(e, t, n = J) {
	if (!e || e.length === 0) return /* @__PURE__ */ new Float32Array();
	if (t === n) return e;
	let r = t / n, i = Math.max(1, Math.round(e.length / r)), a = new Float32Array(i);
	for (let t = 0; t < i; t += 1) {
		let n = Math.floor(t * r), i = Math.min(e.length, Math.floor((t + 1) * r)), o = 0, s = 0;
		for (let t = n; t < i; t += 1) o += e[t], s += 1;
		a[t] = s > 0 ? o / s : e[Math.min(n, e.length - 1)];
	}
	return a;
}
function pe(e, t = J) {
	let n = e.length, r = new ArrayBuffer(44 + n * 2), i = new DataView(r), a = (e, t) => {
		for (let n = 0; n < t.length; n += 1) i.setUint8(e + n, t.charCodeAt(n));
	};
	a(0, "RIFF"), i.setUint32(4, 36 + n * 2, !0), a(8, "WAVE"), a(12, "fmt "), i.setUint32(16, 16, !0), i.setUint16(20, 1, !0), i.setUint16(22, 1, !0), i.setUint32(24, t, !0), i.setUint32(28, t * 2, !0), i.setUint16(32, 2, !0), i.setUint16(34, 16, !0), a(36, "data"), i.setUint32(40, n * 2, !0);
	let o = 44;
	for (let t = 0; t < n; t += 1) {
		let n = Math.max(-1, Math.min(1, e[t]));
		i.setInt16(o, n < 0 ? n * 32768 : n * 32767, !0), o += 2;
	}
	let s = new Uint8Array(r), c = "", l = 32768;
	for (let e = 0; e < s.length; e += l) c += String.fromCharCode(...s.subarray(e, e + l));
	return btoa(c);
}
function Z(e) {
	if (!e || e.length === 0) return 0;
	let t = 0;
	for (let n = 0; n < e.length; n += 1) t += e[n] * e[n];
	return Math.sqrt(t / e.length);
}
function Q(e, t = "auto") {
	if (t && t !== "auto") return t;
	let n = String(e || "");
	return /[\u0900-\u097F]/.test(n) ? "hi-IN" : /[\u0980-\u09FF]/.test(n) ? "bn-IN" : /[\u0A80-\u0AFF]/.test(n) ? "gu-IN" : /[\u0B80-\u0BFF]/.test(n) ? "ta-IN" : /[\u0C00-\u0C7F]/.test(n) ? "te-IN" : /[\u3040-\u30FF]/.test(n) ? "ja-JP" : /[\uAC00-\uD7AF]/.test(n) ? "ko-KR" : /[\u4E00-\u9FFF]/.test(n) ? "zh-CN" : /[\u0600-\u06FF]/.test(n) ? "ar-SA" : /[\u0400-\u04FF]/.test(n) ? "ru-RU" : typeof navigator < "u" && navigator.language ? navigator.language : "en-US";
}
function me(e, { lang: t = "auto", rate: n = 1.02 } = {}) {
	if (typeof window < "u" && window.speechSynthesis && e) try {
		window.speechSynthesis.cancel();
		let r = String(e).replace(/[*_`#>\[\]()]/g, " ").replace(/\s+/g, " ").trim();
		if (!r) return;
		let i = new SpeechSynthesisUtterance(r.slice(0, 700));
		i.lang = Q(r, t), i.rate = n, window.speechSynthesis.speak(i);
	} catch {}
}
function he() {
	try {
		typeof window < "u" && window.speechSynthesis && window.speechSynthesis.cancel();
	} catch {}
}
function ge({ threshold: e = .025, silenceMs: t = 1100, minSpeechMs: n = 260, onLevel: r, onStateChange: i, onUtterance: a, onError: o } = {}) {
	let s = null, c = null, l = null, u = null, d = null, f = !1, p = !1, m = !1, h = 0, g = 0, _ = e, v = t, y = n, b = [], x = 0, S = [], C = 0, w = (e, t) => {
		let n = new Float32Array(t), r = 0;
		for (let t of e) n.set(t, r), r += t.length;
		return n;
	}, T = () => {
		m = !1, h = 0, g = 0, S = [], C = 0;
	}, E = () => {
		if (!m) return;
		let e = Date.now() - h, t = w(S, C), n = s?.sampleRate || J;
		if (T(), i?.(p ? "paused" : "listening"), e < y || t.length === 0) return;
		let r = pe(X(t, n, J), J);
		a?.({
			base64: r,
			mimeType: "audio/wav",
			durationMs: e,
			sampleRate: J
		});
	}, D = (e) => {
		if (!f || p) return;
		let t = new Float32Array(e), n = Z(t);
		r?.(Math.min(1, n * 8));
		let a = Date.now(), o = s?.sampleRate || J, c = Math.round(Y / 1e3 * o);
		if (!m) {
			for (b.push(t), x += t.length; x > c && b.length > 1;) {
				let e = b.shift();
				x -= e.length;
			}
			n >= _ && (m = !0, h = a, g = a, S = [...b], C = x, b = [], x = 0, i?.("speech"));
			return;
		}
		S.push(t), C += t.length, n >= _ * .72 && (g = a);
		let l = a - h;
		(a - g >= v || l >= fe) && E();
	};
	async function O() {
		if (!f) {
			if (typeof navigator > "u" || !navigator.mediaDevices?.getUserMedia) {
				let e = /* @__PURE__ */ Error("Microphone API (getUserMedia) is unavailable in this browser/context.");
				throw o?.(e), i?.("error"), e;
			}
			try {
				c = await navigator.mediaDevices.getUserMedia({ audio: {
					echoCancellation: !0,
					noiseSuppression: !0,
					autoGainControl: !0
				} }), s = new (window.AudioContext || window.webkitAudioContext)(), s.state === "suspended" && await s.resume(), l = s.createMediaStreamSource(c), u = s.createScriptProcessor(2048, 1, 1), d = s.createGain(), d.gain.value = 0, u.onaudioprocess = (e) => {
					let t = e.inputBuffer.getChannelData(0);
					D(t);
				}, l.connect(u), u.connect(d), d.connect(s.destination), f = !0, p = !1, i?.("listening");
			} catch (e) {
				throw await k(), o?.(e), i?.("error"), e;
			}
		}
	}
	async function k() {
		f = !1, p = !1, T(), b = [], x = 0, r?.(0);
		try {
			u?.disconnect(), l?.disconnect(), d?.disconnect(), c?.getTracks().forEach((e) => e.stop()), s && s.state !== "closed" && await s.close();
		} catch {}
		u = null, l = null, d = null, c = null, s = null, i?.("idle");
	}
	return {
		start: O,
		stop: k,
		setPaused(e) {
			p = !!e, p && m && T(), f && i?.(p ? "paused" : "listening");
		},
		updateConfig(e = {}) {
			typeof e.threshold == "number" && (_ = e.threshold), typeof e.silenceMs == "number" && (v = e.silenceMs), typeof e.minSpeechMs == "number" && (y = e.minSpeechMs);
		},
		isRunning: () => f
	};
}
function _e() {
	return typeof window > "u" ? !1 : !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}
function ve({ lang: e = "", onResult: t, onError: n } = {}) {
	if (!_e()) return n?.(/* @__PURE__ */ Error("Web SpeechRecognition is not supported in this browser.")), () => {};
	let r = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
	return r.continuous = !1, r.interimResults = !1, e && e !== "auto" && (r.lang = e), r.onresult = (e) => {
		let n = e.results?.[0]?.[0]?.transcript || "";
		n.trim() && t?.(n.trim());
	}, r.onerror = (e) => n?.(Error(e.error || "SpeechRecognition failed")), r.start(), () => {
		try {
			r.stop();
		} catch {}
	};
}
// src/lib/react/AssistantContext.jsx
var ye = e(null), be = 0, xe = () => `msg-${++be}-${Date.now()}`;
function Se(e, t) {
	let n = W({ enableWebSearch: t }), r = Array.from(e.values()).map((e) => ({
		name: e.name,
		description: e.description || `Project action: ${e.name}`,
		parameters: e.parameters || {
			type: c.OBJECT,
			properties: {}
		}
	}));
	return [...n, ...r];
}
function Ce({ projectId: e = "default", projectName: n = "React App", projectDescription: s = "", apiKey: c = "", endpoint: l = "", models: d, enableWebSearch: f = !0, defaultAutoListen: p = !1, defaultAutoSpeak: m = !1, customInstructions: h = "", storage: g, onSettingsChange: _, children: v }) {
	let y = i(() => ({
		apiKey: c,
		endpoint: l,
		models: d,
		enableWebSearch: f,
		autoListen: p,
		autoSpeak: m,
		customInstructions: h
	}), [
		c,
		l,
		d,
		f,
		p,
		m,
		h
	]), [b, x] = o(() => N(e, y, g)), [S, C] = o([]), [w, T] = o(!1), [E, D] = o("Ready"), [O, k] = o("idle"), [A, j] = o(0), [M, I] = o(""), [L, R] = o(null), [z, B] = o([]), V = a(/* @__PURE__ */ new Map()), H = a(/* @__PURE__ */ new Map()), U = a(b), te = a(S), W = a(w), G = a(null), K = a(null), se = a(null);
	U.current = b, te.current = S, W.current = w, r(() => {
		x(N(e, y, g));
	}, [
		e,
		y,
		g
	]);
	let q = t((t) => {
		x((n) => {
			let r = P(e, typeof t == "function" ? t(n) : {
				...n,
				...t
			}, g);
			return _?.(r), r;
		});
	}, [
		e,
		g,
		_
	]), le = t(() => {
		F(e, g);
		let t = N(e, y, g);
		return x(t), _?.(t), t;
	}, [
		e,
		y,
		g,
		_
	]), ue = t((e) => e?.name ? (V.current.set(e.name, e), B(Array.from(V.current.keys())), () => {
		V.current.delete(e.name), B(Array.from(V.current.keys()));
	}) : () => {}, []), J = t((e, t) => {
		t === void 0 ? H.current.delete(e) : H.current.set(e, t);
	}, []), Y = t(() => {
		let e = {};
		for (let [t, n] of H.current.entries()) e[t] = n;
		return e;
	}, []), fe = t((e, t) => new Promise((n) => {
		se.current = n, R({
			toolName: e,
			args: t
		});
	}), []), X = t((e) => {
		R(null);
		let t = se.current;
		se.current = null, t?.(!!e);
	}, []), pe = t(async (e, t) => {
		let n = U.current;
		if (e === "get_project_snapshot") return {
			...ee(),
			projectState: Y(),
			registeredActions: Array.from(V.current.keys())
		};
		if (e === "click_element") return ne(t);
		if (e === "set_input_value") return re(t);
		if (e === "scroll_page") return ie(t);
		if (e === "navigate_to") return ae(t);
		if (e === "read_page_content") return oe(t);
		if (e === "web_search") return await ce({
			apiKey: n.apiKey,
			endpoint: n.endpoint,
			models: n.models,
			query: t?.query,
			signal: K.current?.signal
		});
		let r = V.current.get(e);
		if (!r) return { error: `Unknown tool or project action "${e}".` };
		if (r.destructive && n.confirmDestructive && !await fe(e, t)) return {
			cancelled: !0,
			message: "User declined destructive action."
		};
		let i = await r.handler(t || {});
		return i === void 0 ? { ok: !0 } : i;
	}, [fe, Y]), Z = t(async ({ displayText: t, userParts: r, audioDurationMs: i }) => {
		if (W.current) return null;
		let a = {
			id: xe(),
			role: "user",
			text: t,
			audioDurationMs: i || null,
			createdAt: Date.now()
		}, o = te.current.slice(-12);
		C((e) => [...e, a]), T(!0), D("Thinking..."), he(), G.current?.setPaused(!0);
		let c = new AbortController();
		K.current = c;
		try {
			let t = U.current, i = Se(V.current, t.enableWebSearch), a = await de({
				settings: t,
				projectMeta: {
					id: e,
					name: n,
					description: s
				},
				projectContext: Y(),
				history: o,
				userParts: r,
				functionDeclarations: i,
				executeTool: pe,
				signal: c.signal,
				onStatus: (e) => D(e)
			}), l = {
				id: xe(),
				role: "assistant",
				text: a.text,
				model: a.model,
				toolRuns: a.toolRuns || [],
				citations: a.citations || [],
				createdAt: Date.now()
			};
			return C((e) => [...e, l]), D("Ready"), t.autoSpeak && a.text && me(a.text, { lang: t.preferredLanguage }), l;
		} catch (e) {
			if (e?.name === "AbortError") return D("Stopped"), null;
			let t = {
				id: xe(),
				role: "assistant",
				text: e?.message || "Assistant request failed.",
				isError: !0,
				createdAt: Date.now()
			};
			return C((e) => [...e, t]), D("Error"), t;
		} finally {
			K.current = null, T(!1), G.current?.setPaused(!1);
		}
	}, [
		pe,
		Y,
		s,
		e,
		n
	]), Q = t(async (e) => {
		let t = String(e || "").trim();
		return t ? Z({
			displayText: t,
			userParts: [{ text: t }]
		}) : null;
	}, [Z]), be = t(async ({ base64: e, mimeType: t = "audio/wav", durationMs: n }) => {
		if (!e) return null;
		let r = ((n || 0) / 1e3).toFixed(1);
		return Z({
			displayText: `Voice command (${r}s)`,
			audioDurationMs: n,
			userParts: [{ inlineData: {
				data: e,
				mimeType: t
			} }, { text: "Understand this spoken user audio in whatever language was spoken, execute the appropriate project actions or web search if needed, and reply concisely in the same language." }]
		});
	}, [Z]), Ce = a(be);
	Ce.current = be, r(() => {
		if (!b.autoListen) {
			G.current?.stop(), G.current = null, k("idle"), j(0);
			return;
		}
		I("");
		let e = ge({
			threshold: b.vadThreshold,
			silenceMs: b.vadSilenceMs,
			minSpeechMs: b.vadMinSpeechMs,
			onLevel: (e) => j(e),
			onStateChange: (e) => k(e),
			onUtterance: (e) => {
				W.current || Ce.current?.(e);
			},
			onError: (e) => {
				I(e?.message || "Microphone permission denied or unavailable.");
			}
		});
		return G.current = e, e.start().catch(() => {
			q({ autoListen: !1 });
		}), () => {
			e.stop(), G.current === e && (G.current = null);
		};
	}, [b.autoListen]), r(() => {
		G.current?.updateConfig({
			threshold: b.vadThreshold,
			silenceMs: b.vadSilenceMs,
			minSpeechMs: b.vadMinSpeechMs
		});
	}, [
		b.vadThreshold,
		b.vadSilenceMs,
		b.vadMinSpeechMs
	]);
	let $ = t(() => {
		I(""), q((e) => ({ autoListen: !e.autoListen }));
	}, [q]), we = t(() => (I(""), ve({
		lang: U.current.preferredLanguage,
		onResult: (e) => Q(e),
		onError: (e) => I(e?.message || "Speech recognition failed.")
	})), [Q]), Te = t(() => {
		K.current?.abort(), he(), X(!1);
	}, [X]), Ee = t(() => {
		C([]), D("Ready");
	}, []), De = i(() => ({
		projectId: e,
		projectName: n,
		projectDescription: s,
		settings: b,
		updateSettings: q,
		resetSettings: le,
		messages: S,
		busy: w,
		statusText: E,
		vadState: O,
		audioLevel: A,
		voiceError: M,
		pendingConfirm: L,
		resolveConfirm: X,
		sendText: Q,
		sendAudio: be,
		toggleAutoListen: $,
		triggerWebSpeechFallback: we,
		isSpeechRecognitionSupported: _e(),
		cancelTurn: Te,
		clearHistory: Ee,
		registerAction: ue,
		setProjectStateSlice: J,
		registeredActionNames: z
	}), [
		e,
		n,
		s,
		b,
		q,
		le,
		S,
		w,
		E,
		O,
		A,
		M,
		L,
		X,
		Q,
		be,
		$,
		we,
		Te,
		Ee,
		ue,
		J,
		z
	]);
	return /* @__PURE__ */ u(ye.Provider, {
		value: De,
		children: v
	});
}
function $() {
	let e = n(ye);
	if (!e) throw Error("useAssistant() must be used inside <AssistantProvider>.");
	return e;
}
function we(e, t = []) {
	let { registerAction: n } = $(), i = a(e?.handler);
	i.current = e?.handler, r(() => {
		if (e?.name) return n({
			name: e.name,
			description: e.description,
			parameters: e.parameters,
			destructive: !!e.destructive,
			handler: (e) => i.current?.(e)
		});
	}, [
		n,
		e?.name,
		e?.description,
		e?.destructive,
		...t
	]);
}
function Te(e, t) {
	let { setProjectStateSlice: n } = $();
	r(() => (n(e, t), () => n(e, void 0)), [
		e,
		t,
		n
	]);
}
// src/lib/react/AssistantSettings.jsx
function Ee({ title: e = "AI Assistant Project Settings", compact: t = !1, className: n = "" }) {
	let { projectId: r, projectName: i, settings: a, updateSettings: s, resetSettings: c, registeredActionNames: l } = $(), [O, k] = o(a.apiKey), [A, j] = o(a.endpoint), [M, N] = o((a.models || D).join(", ")), [P, F] = o(a.customInstructions || ""), [I, L] = o(!1), [R, z] = o(""), [B, V] = o(null);
	return /* @__PURE__ */ d(w, {
		className: `mka-settings-grid ${n}`.trim(),
		children: [
			/* @__PURE__ */ d("div", {
				className: "mka-row",
				children: [/* @__PURE__ */ d("div", { children: [/* @__PURE__ */ u(b, {
					as: t ? "h3" : "h2",
					children: e
				}), /* @__PURE__ */ d("p", {
					className: "mk-muted",
					style: { margin: "0.2rem 0 0" },
					children: [
						"Project ID: ",
						/* @__PURE__ */ u("code", { children: r }),
						" (",
						i,
						")"
					]
				})] }), /* @__PURE__ */ u(p, { children: a.apiKey || a.endpoint ? "Configured" : "Needs Key" })]
			}),
			R && /* @__PURE__ */ u(f, {
				success: !0,
				children: R
			}),
			/* @__PURE__ */ d("form", {
				onSubmit: (e) => {
					e.preventDefault(), s({
						apiKey: O,
						endpoint: A,
						models: M,
						customInstructions: P
					}), z(`Saved settings for project "${r}".`), setTimeout(() => z(""), 3e3);
				},
				className: "mka-settings-grid",
				children: [
					/* @__PURE__ */ u(y, {
						label: "Gemini API Key",
						hint: "Stored locally per project (or leave empty if using a backend proxy endpoint below).",
						children: /* @__PURE__ */ d("div", {
							style: {
								display: "flex",
								gap: "0.4rem",
								alignItems: "center"
							},
							children: [/* @__PURE__ */ u(x, {
								type: I ? "text" : "password",
								value: O,
								onChange: (e) => k(e.target.value),
								placeholder: "AIza...",
								autoComplete: "off",
								style: { flex: 1 }
							}), /* @__PURE__ */ u(m, {
								sm: !0,
								onClick: () => L((e) => !e),
								children: I ? "Hide" : "Show"
							})]
						})
					}),
					/* @__PURE__ */ u(y, {
						label: "Optional Proxy Endpoint",
						hint: "If set without a client API key, requests POST to this server route.",
						children: /* @__PURE__ */ u(x, {
							type: "text",
							value: A,
							onChange: (e) => j(e.target.value),
							placeholder: "/api/assistant"
						})
					}),
					/* @__PURE__ */ u(y, {
						label: "Gemini Model Fallback Chain",
						hint: "Tried in order when a model is busy or rate-limited.",
						children: /* @__PURE__ */ u(x, {
							type: "text",
							code: !0,
							value: M,
							onChange: (e) => N(e.target.value),
							placeholder: D.join(", ")
						})
					}),
					!t && /* @__PURE__ */ u(y, {
						label: "Custom Project Instructions",
						hint: "Extra domain guidance for how the assistant operates in this project.",
						children: /* @__PURE__ */ u(T, {
							rows: 3,
							value: P,
							onChange: (e) => F(e.target.value),
							placeholder: "e.g. Always confirm before deleting items. Prioritize Workspace actions."
						})
					}),
					/* @__PURE__ */ d("div", {
						style: {
							display: "flex",
							gap: "0.5rem",
							flexWrap: "wrap"
						},
						children: [/* @__PURE__ */ u(m, {
							type: "submit",
							primary: !0,
							children: "Save Project Settings"
						}), /* @__PURE__ */ u(m, {
							type: "button",
							onClick: () => {
								let e = c();
								k(e.apiKey), j(e.endpoint), N((e.models || D).join(", ")), F(e.customInstructions || ""), z("Reset to project defaults."), setTimeout(() => z(""), 3e3);
							},
							children: "Reset Defaults"
						})]
					})
				]
			}),
			/* @__PURE__ */ u(v, {}),
			/* @__PURE__ */ d(h, {
				className: "mka-settings-grid",
				children: [
					/* @__PURE__ */ d("div", {
						className: "mka-row",
						children: [/* @__PURE__ */ d("span", { children: [
							/* @__PURE__ */ u("strong", { children: "Auto Audio Recognizer (VAD)" }),
							/* @__PURE__ */ u("br", {}),
							/* @__PURE__ */ u("small", {
								className: "mk-muted",
								children: "Automatically captures speech in any language"
							})
						] }), /* @__PURE__ */ u(E, {
							checked: a.autoListen,
							onChange: (e) => s({ autoListen: e.target.checked }),
							"aria-label": "Toggle Auto Audio Recognizer"
						})]
					}),
					/* @__PURE__ */ d("div", {
						className: "mka-row",
						children: [/* @__PURE__ */ d("span", { children: [
							/* @__PURE__ */ u("strong", { children: "Auto-Speak Replies (TTS)" }),
							/* @__PURE__ */ u("br", {}),
							/* @__PURE__ */ u("small", {
								className: "mk-muted",
								children: "Read replies aloud in detected language"
							})
						] }), /* @__PURE__ */ u(E, {
							checked: a.autoSpeak,
							onChange: (e) => s({ autoSpeak: e.target.checked }),
							"aria-label": "Toggle Auto Speak Replies"
						})]
					}),
					/* @__PURE__ */ d("div", {
						className: "mka-row",
						children: [/* @__PURE__ */ d("span", { children: [
							/* @__PURE__ */ u("strong", { children: "Google Web Search Grounding" }),
							/* @__PURE__ */ u("br", {}),
							/* @__PURE__ */ u("small", {
								className: "mk-muted",
								children: "Allow live web search for external queries"
							})
						] }), /* @__PURE__ */ u(E, {
							checked: a.enableWebSearch,
							onChange: (e) => s({ enableWebSearch: e.target.checked }),
							"aria-label": "Toggle Web Search"
						})]
					}),
					/* @__PURE__ */ d("div", {
						className: "mka-row",
						children: [/* @__PURE__ */ d("span", { children: [
							/* @__PURE__ */ u("strong", { children: "Confirm Destructive Actions" }),
							/* @__PURE__ */ u("br", {}),
							/* @__PURE__ */ u("small", {
								className: "mk-muted",
								children: "Prompt before running destructive project actions"
							})
						] }), /* @__PURE__ */ u(E, {
							checked: a.confirmDestructive,
							onChange: (e) => s({ confirmDestructive: e.target.checked }),
							"aria-label": "Toggle Destructive Confirmation"
						})]
					}),
					/* @__PURE__ */ u(y, {
						label: `Voice Sensitivity Threshold (${a.vadThreshold.toFixed(3)})`,
						children: /* @__PURE__ */ u(S, {
							min: .005,
							max: .12,
							step: .003,
							value: a.vadThreshold,
							onChange: (e) => s({ vadThreshold: Number(e.target.value) })
						})
					}),
					/* @__PURE__ */ u(y, {
						label: `End-of-Speech Silence (${a.vadSilenceMs} ms)`,
						children: /* @__PURE__ */ u(S, {
							min: 500,
							max: 2500,
							step: 100,
							value: a.vadSilenceMs,
							onChange: (e) => s({ vadSilenceMs: Number(e.target.value) })
						})
					}),
					/* @__PURE__ */ u(y, {
						label: "Response Language",
						children: /* @__PURE__ */ d(C, {
							value: a.preferredLanguage,
							onChange: (e) => s({ preferredLanguage: e.target.value }),
							children: [
								/* @__PURE__ */ u("option", {
									value: "auto",
									children: "Auto (Match User Language)"
								}),
								/* @__PURE__ */ u("option", {
									value: "en-US",
									children: "English (en-US)"
								}),
								/* @__PURE__ */ u("option", {
									value: "hi-IN",
									children: "Hindi (hi-IN)"
								}),
								/* @__PURE__ */ u("option", {
									value: "mr-IN",
									children: "Marathi (mr-IN)"
								}),
								/* @__PURE__ */ u("option", {
									value: "es-ES",
									children: "Spanish (es-ES)"
								}),
								/* @__PURE__ */ u("option", {
									value: "fr-FR",
									children: "French (fr-FR)"
								}),
								/* @__PURE__ */ u("option", {
									value: "de-DE",
									children: "German (de-DE)"
								}),
								/* @__PURE__ */ u("option", {
									value: "ja-JP",
									children: "Japanese (ja-JP)"
								}),
								/* @__PURE__ */ u("option", {
									value: "ar-SA",
									children: "Arabic (ar-SA)"
								})
							]
						})
					})
				]
			}),
			/* @__PURE__ */ u(_, {
				summary: "Project Diagnostics (Actions & Live DOM)",
				children: /* @__PURE__ */ d("div", {
					style: {
						display: "flex",
						flexDirection: "column",
						gap: "0.5rem",
						marginTop: "0.5rem"
					},
					children: [/* @__PURE__ */ d("div", { children: [/* @__PURE__ */ d("small", {
						className: "mk-muted",
						children: [
							"Registered custom actions (",
							l.length,
							"):"
						]
					}), /* @__PURE__ */ u("div", {
						style: {
							display: "flex",
							flexWrap: "wrap",
							gap: "0.35rem",
							marginTop: "0.3rem"
						},
						children: l.length ? l.map((e) => /* @__PURE__ */ u(g, { children: e }, e)) : /* @__PURE__ */ u("small", {
							className: "mk-muted",
							children: "None registered (using automatic DOM control)."
						})
					})] }), /* @__PURE__ */ d("div", {
						className: "mka-row",
						children: [/* @__PURE__ */ u(m, {
							sm: !0,
							onClick: () => {
								let e = ee();
								V(e.controls?.length ?? 0);
							},
							children: "Scan Live DOM Controls"
						}), B !== null && /* @__PURE__ */ d(p, { children: [B, " interactive controls detected"] })]
					})]
				})
			})
		]
	});
}
// src/lib/react/AssistantWidget.jsx
var De = [
	"What can I do on this page?",
	"Switch to dark Glass theme",
	"Search the web for latest Vite release"
];
function Oe(e, t) {
	return t ? "mka-dot mka-dot--busy" : e === "speech" ? "mka-dot mka-dot--speech" : e === "listening" ? "mka-dot mka-dot--listening" : e === "error" ? "mka-dot mka-dot--error" : "mka-dot";
}
function ke(e, t) {
	return t ? "Working…" : e === "speech" ? "Hearing speech…" : e === "listening" ? "Auto-listening (any language)" : e === "paused" ? "Mic paused" : e === "error" ? "Mic error" : "Mic off";
}
function Ae({ title: e = "AI Assistant", defaultOpen: t = !1, suggestions: n = De, morph: i, scheme: s }) {
	let { projectName: c, settings: _, messages: v, busy: y, statusText: b, vadState: S, audioLevel: C, voiceError: T, pendingConfirm: E, resolveConfirm: D, sendText: O, toggleAutoListen: k, triggerWebSpeechFallback: A, isSpeechRecognitionSupported: j, cancelTurn: M, clearHistory: N } = $(), [P, F] = o(t), [I, L] = o("chat"), [R, z] = o(""), B = a(null);
	r(() => {
		B.current && I === "chat" && (B.current.scrollTop = B.current.scrollHeight);
	}, [
		v,
		P,
		I,
		E
	]);
	let V = async (e) => {
		e.preventDefault();
		let t = R.trim();
		t && !y && (z(""), await O(t));
	}, H = {};
	i && (H["data-morph"] = i), s && (H["data-mk-scheme"] = s);
	let ee = !_.apiKey && !_.endpoint;
	return /* @__PURE__ */ d("div", {
		className: "mka-root",
		"data-assistant-ignore": "true",
		...H,
		children: [P && /* @__PURE__ */ d(w, {
			className: "mka-panel",
			role: "dialog",
			"aria-label": e,
			children: [
				/* @__PURE__ */ d("div", {
					className: "mka-header",
					children: [/* @__PURE__ */ d("div", {
						className: "mka-header__title",
						children: [
							/* @__PURE__ */ u("span", {
								className: Oe(S, y),
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ u("strong", { children: e }),
							/* @__PURE__ */ u(p, { children: c })
						]
					}), /* @__PURE__ */ d("div", {
						className: "mka-header__actions",
						children: [
							/* @__PURE__ */ u(m, {
								sm: !0,
								primary: _.autoListen,
								onClick: k,
								title: "Toggle automatic multilingual voice recognition",
								children: _.autoListen ? "Mic On" : "Auto Mic"
							}),
							/* @__PURE__ */ u(m, {
								sm: !0,
								onClick: () => L((e) => e === "chat" ? "settings" : "chat"),
								children: I === "chat" ? "Settings" : "Chat"
							}),
							I === "chat" && v.length > 0 && /* @__PURE__ */ u(m, {
								sm: !0,
								onClick: N,
								title: "Clear conversation",
								children: "Clear"
							}),
							/* @__PURE__ */ u(m, {
								sm: !0,
								onClick: () => F(!1),
								"aria-label": "Minimize assistant",
								children: "✕"
							})
						]
					})]
				}),
				/* @__PURE__ */ d(h, {
					className: "mka-status-bar",
					children: [
						/* @__PURE__ */ u("span", { children: y ? b : ke(S, y) }),
						/* @__PURE__ */ u("div", {
							className: "mka-meter",
							"aria-hidden": "true",
							children: /* @__PURE__ */ u("div", {
								className: "mka-meter__fill",
								style: { width: `${Math.round(C * 100)}%` }
							})
						}),
						y && /* @__PURE__ */ u(m, {
							sm: !0,
							onClick: M,
							children: "Stop"
						})
					]
				}),
				T && /* @__PURE__ */ u(f, {
					warn: !0,
					children: T
				}),
				I === "settings" ? /* @__PURE__ */ u("div", {
					className: "mka-settings-scroll",
					children: /* @__PURE__ */ u(Ee, {
						compact: !0,
						title: "Project Assistant Config"
					})
				}) : /* @__PURE__ */ d(l, { children: [
					ee && /* @__PURE__ */ d(f, {
						info: !0,
						children: [
							"Add a Gemini API key in",
							" ",
							/* @__PURE__ */ u("button", {
								type: "button",
								className: "mk-link",
								style: {
									background: "none",
									border: "none",
									padding: 0,
									cursor: "pointer"
								},
								onClick: () => L("settings"),
								children: "Settings"
							}),
							" ",
							"(or your Admin Panel) to enable AI control."
						]
					}),
					/* @__PURE__ */ d("div", {
						className: "mka-messages",
						ref: B,
						children: [
							v.length === 0 && /* @__PURE__ */ d(h, {
								className: "mka-msg",
								children: [/* @__PURE__ */ d("div", { children: [/* @__PURE__ */ d("strong", { children: [
									"Ready to control ",
									c,
									"."
								] }), /* @__PURE__ */ u("p", {
									className: "mk-muted",
									style: { margin: "0.25rem 0 0.5rem" },
									children: "Speak in any language (enable Auto Mic) or type a request. I can inspect the UI, run app actions, fill forms, change themes, and search the web."
								})] }), /* @__PURE__ */ u("div", {
									className: "mka-suggestions",
									children: n.map((e) => /* @__PURE__ */ u(m, {
										sm: !0,
										onClick: () => O(e),
										children: e
									}, e))
								})]
							}),
							v.map((t) => /* @__PURE__ */ d(h, {
								className: `mka-msg ${t.role === "user" ? "mka-msg--user" : "mka-msg--assistant"}`,
								children: [
									/* @__PURE__ */ d("div", {
										className: "mka-msg__meta",
										children: [/* @__PURE__ */ u("span", { children: t.role === "user" ? "You" : e }), t.model && /* @__PURE__ */ u("span", { children: t.model })]
									}),
									t.isError ? /* @__PURE__ */ u(f, {
										danger: !0,
										children: t.text
									}) : /* @__PURE__ */ u("div", { children: t.text }),
									Array.isArray(t.toolRuns) && t.toolRuns.length > 0 && /* @__PURE__ */ u("div", {
										className: "mka-tools",
										children: t.toolRuns.map((e, t) => /* @__PURE__ */ d(g, { children: [
											e.ok ? "✓" : "✕",
											" ",
											e.name
										] }, `${e.name}-${t}`))
									}),
									Array.isArray(t.citations) && t.citations.length > 0 && /* @__PURE__ */ u("div", {
										className: "mka-citations",
										children: t.citations.map((e) => /* @__PURE__ */ d("a", {
											href: e.url,
											target: "_blank",
											rel: "noreferrer",
											className: "mk-chip mk-link",
											children: ["↗ ", e.title]
										}, e.url))
									})
								]
							}, t.id)),
							E && /* @__PURE__ */ u(f, {
								warn: !0,
								children: /* @__PURE__ */ d("div", { children: [
									/* @__PURE__ */ u("strong", { children: "Confirm action:" }),
									" ",
									/* @__PURE__ */ u("code", { children: E.toolName }),
									/* @__PURE__ */ u("pre", {
										style: {
											margin: "0.35rem 0",
											fontSize: "0.75rem",
											whiteSpace: "pre-wrap"
										},
										children: JSON.stringify(E.args, null, 2)
									}),
									/* @__PURE__ */ d("div", {
										style: {
											display: "flex",
											gap: "0.4rem"
										},
										children: [/* @__PURE__ */ u(m, {
											sm: !0,
											primary: !0,
											onClick: () => D(!0),
											children: "Allow"
										}), /* @__PURE__ */ u(m, {
											sm: !0,
											onClick: () => D(!1),
											children: "Cancel"
										})]
									})
								] })
							})
						]
					}),
					/* @__PURE__ */ d("form", {
						onSubmit: V,
						className: "mka-composer",
						children: [
							/* @__PURE__ */ u(x, {
								className: "mka-composer__input",
								value: R,
								onChange: (e) => z(e.target.value),
								placeholder: "Ask or command in any language…",
								disabled: y
							}),
							j && !_.autoListen && /* @__PURE__ */ u(m, {
								sm: !0,
								onClick: A,
								disabled: y,
								title: "Quick browser voice dictation",
								children: "🎙"
							}),
							/* @__PURE__ */ u(m, {
								type: "submit",
								primary: !0,
								disabled: y || !R.trim(),
								children: "Send"
							})
						]
					})
				] })
			]
		}), /* @__PURE__ */ d(m, {
			primary: !0,
			className: "mka-trigger",
			onClick: () => F((e) => !e),
			"aria-expanded": P,
			children: [
				/* @__PURE__ */ u("span", {
					className: Oe(S, y),
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ u("span", { children: P ? "Hide Assistant" : e }),
				_.autoListen && /* @__PURE__ */ u(p, { children: "Auto Mic" })
			]
		})]
	});
}
export { K as AssistantAIError, Ce as AssistantProvider, Ee as AssistantSettings, Ae as AssistantWidget, D as DEFAULT_MODELS, O as DEFAULT_SETTINGS, le as buildSystemPrompt, ee as captureDomSnapshot, F as clearProjectSettings, ne as clickDomElement, Z as computeRms, ge as createAutoVadEngine, X as downsampleFloat32, pe as encodeWavBase64, W as getBuiltinDeclarations, Q as inferSpeechLanguage, _e as isSpeechRecognitionSupported, N as loadProjectSettings, ae as navigateDom, j as normalizeSettings, oe as readDomContent, de as runAssistantTurn, ce as runWebSearch, P as saveProjectSettings, ie as scrollDomPage, re as setDomInputValue, me as speakText, ve as startWebSpeechOnce, he as stopSpeaking, A as storageKeyFor, $ as useAssistant, we as useAssistantAction, Te as useAssistantState, q as withModelFallback };
