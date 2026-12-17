import { Type } from '@google/genai';

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="link"]',
  '[data-assistant-target]',
].join(',');

let aidSeq = 0;

function isIgnored(el) {
  return Boolean(el?.closest?.('[data-assistant-ignore="true"]'));
}

function isElementVisible(el) {
  if (!el || isIgnored(el)) return false;
  if (el.hidden || el.getAttribute?.('aria-hidden') === 'true') return false;
  let cur = el;
  while (cur && cur.nodeType === 1) {
    if (cur.hidden || cur.getAttribute?.('aria-hidden') === 'true') return false;
    const inline = cur.style;
    if (inline?.display === 'none' || inline?.visibility === 'hidden') return false;
    if (typeof window !== 'undefined' && window.getComputedStyle) {
      const cs = window.getComputedStyle(cur);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    cur = cur.parentElement;
  }
  return true;
}

function cleanText(str, max = 140) {
  const s = String(str || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function labelForElement(el) {
  const aria = el.getAttribute?.('aria-label') || el.getAttribute?.('title') || el.getAttribute?.('placeholder');
  if (aria) return cleanText(aria, 90);

  if (el.id && typeof document !== 'undefined') {
    const lbl = document.querySelector(`label[for="${CSS?.escape ? CSS.escape(el.id) : el.id}"]`);
    if (lbl && !isIgnored(lbl)) return cleanText(lbl.textContent, 90);
  }

  const parentLabel = el.closest?.('label');
  if (parentLabel && !isIgnored(parentLabel)) {
    const clone = parentLabel.cloneNode(true);
    clone.querySelectorAll?.('input, select, textarea').forEach((n) => n.remove());
    const txt = cleanText(clone.textContent, 90);
    if (txt) return txt;
  }

  return cleanText(el.textContent || el.value || el.name || el.id || '', 90);
}

function ensureAid(el) {
  let aid = el.getAttribute('data-aid');
  if (!aid) {
    aidSeq += 1;
    aid = `aid-${aidSeq}`;
    el.setAttribute('data-aid', aid);
  }
  return aid;
}

/**
 * Capture a compact snapshot of the live host application DOM, excluding the assistant widget.
 */
export function captureDomSnapshot(root = typeof document !== 'undefined' ? document.body : null) {
  if (!root || typeof document === 'undefined') {
    return { url: '', title: '', headings: [], controls: [], textSummary: '' };
  }

  const headings = [];
  root.querySelectorAll('h1, h2, h3').forEach((h) => {
    if (!isElementVisible(h)) return;
    const text = cleanText(h.textContent, 100);
    if (text) headings.push({ level: h.tagName.toLowerCase(), text });
  });

  const controls = [];
  root.querySelectorAll(INTERACTIVE_SELECTOR).forEach((el) => {
    if (!isElementVisible(el)) return;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;

    const tag = el.tagName.toLowerCase();
    const type = tag === 'input' ? (el.getAttribute('type') || 'text').toLowerCase() : tag;
    const aid = ensureAid(el);
    const label = labelForElement(el);

    const item = {
      aid,
      tag,
      type,
      role: el.getAttribute('role') || undefined,
      label,
    };

    if (el.name) item.name = el.name;
    if (el.id) item.id = el.id;
    if (tag === 'a' && el.getAttribute('href')) item.href = el.getAttribute('href');
    if (el.getAttribute('aria-pressed') != null) item.pressed = el.getAttribute('aria-pressed') === 'true';
    if (el.getAttribute('aria-checked') != null) item.checked = el.getAttribute('aria-checked') === 'true';
    if (el.getAttribute('aria-selected') != null) item.selected = el.getAttribute('aria-selected') === 'true';

    if (type === 'checkbox' || type === 'radio') {
      item.checked = Boolean(el.checked);
      item.value = el.value;
    } else if (tag === 'input' || tag === 'textarea') {
      item.value = type === 'password' ? (el.value ? '••••' : '') : cleanText(el.value, 120);
    } else if (tag === 'select') {
      item.value = el.value;
      item.options = Array.from(el.options || [])
        .slice(0, 25)
        .map((o) => ({ value: o.value, label: cleanText(o.textContent, 60) }));
    }

    controls.push(item);
  });

  const alerts = [];
  root.querySelectorAll('[role="alert"], [role="status"], .mk-alert').forEach((a) => {
    if (!isElementVisible(a)) return;
    const txt = cleanText(a.textContent, 160);
    if (txt) alerts.push(txt);
  });

  return {
    url: typeof window !== 'undefined' ? window.location.href : '',
    title: document.title || '',
    headings: headings.slice(0, 20),
    alerts: alerts.slice(0, 10),
    controls: controls.slice(0, 120),
  };
}

/**
 * Resolve a target element by aid, CSS selector, or label/text match (never matching assistant UI).
 */
export function resolveTargetElement({ aid, selector, label } = {}, root = typeof document !== 'undefined' ? document.body : null) {
  if (!root || typeof document === 'undefined') return null;

  if (aid) {
    const byAid = root.querySelector(`[data-aid="${CSS?.escape ? CSS.escape(aid) : aid}"]`);
    if (byAid && !isIgnored(byAid)) return byAid;
  }

  if (selector) {
    try {
      const candidates = root.querySelectorAll(selector);
      for (const c of candidates) {
        if (isElementVisible(c)) return c;
      }
    } catch {
      // Fall back to text matching on invalid selector.
    }
  }

  const query = cleanText(label || selector || '', 120).toLowerCase();
  if (!query) return null;

  const els = Array.from(root.querySelectorAll(INTERACTIVE_SELECTOR)).filter(isElementVisible);
  let partial = null;
  for (const el of els) {
    const lbl = labelForElement(el).toLowerCase();
    const val = String(el.value || '').toLowerCase();
    if (lbl === query || val === query) return el;
    if (!partial && (lbl.includes(query) || val.includes(query))) partial = el;
  }
  return partial;
}

function setNativeProperty(el, prop, value) {
  const proto = Object.getPrototypeOf(el);
  const desc = Object.getOwnPropertyDescriptor(proto, prop);
  if (desc?.set) {
    desc.set.call(el, value);
  } else {
    el[prop] = value;
  }
}

/**
 * Click any visible project UI control safely.
 */
export function clickDomElement(args) {
  const el = resolveTargetElement(args);
  if (!el) return { error: `Element not found (${JSON.stringify(args)})` };
  if (el.disabled || el.getAttribute?.('aria-disabled') === 'true') {
    return { error: `Element "${labelForElement(el)}" is disabled.` };
  }
  el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  el.focus?.();
  el.click();
  return { ok: true, clicked: labelForElement(el), aid: ensureAid(el) };
}

/**
 * Update an input, textarea, select, checkbox, radio, or range control in a React-compatible way.
 */
export function setDomInputValue({ aid, selector, label, value, checked }) {
  const el = resolveTargetElement({ aid, selector, label });
  if (!el) return { error: `Input element not found (${aid || selector || label || ''})` };

  const tag = el.tagName.toLowerCase();
  const type = tag === 'input' ? (el.getAttribute('type') || 'text').toLowerCase() : tag;

  el.focus?.();

  if (type === 'checkbox' || type === 'radio') {
    const targetChecked = typeof checked === 'boolean' ? checked : String(value).toLowerCase() !== 'false';
    if (Boolean(el.checked) !== targetChecked) {
      el.click();
    }
    return { ok: true, aid: ensureAid(el), label: labelForElement(el), checked: Boolean(el.checked) };
  }

  if (tag === 'select') {
    const strVal = String(value ?? '');
    const match = Array.from(el.options || []).find(
      (o) => o.value === strVal || o.textContent.trim().toLowerCase() === strVal.trim().toLowerCase(),
    );
    if (!match) {
      return {
        error: `Option "${strVal}" not found in select "${labelForElement(el)}". Available: ${Array.from(el.options || [])
          .map((o) => o.textContent.trim())
          .join(', ')}`,
      };
    }
    setNativeProperty(el, 'value', match.value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, aid: ensureAid(el), label: labelForElement(el), value: match.value };
  }

  if (tag === 'input' || tag === 'textarea') {
    setNativeProperty(el, 'value', String(value ?? ''));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, aid: ensureAid(el), label: labelForElement(el), value: el.value };
  }

  if (el.isContentEditable) {
    el.textContent = String(value ?? '');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return { ok: true, aid: ensureAid(el), label: labelForElement(el), value: el.textContent };
  }

  return { error: `Element "${labelForElement(el)}" (${tag}) is not editable.` };
}

/**
 * Scroll window or bring a target element into view.
 */
export function scrollDomPage({ direction = 'down', amount = 450, aid, selector, label } = {}) {
  if (typeof window === 'undefined') return { error: 'Window unavailable.' };
  if (aid || selector || label) {
    const el = resolveTargetElement({ aid, selector, label });
    if (!el) return { error: 'Scroll target not found.' };
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    return { ok: true, scrolledTo: labelForElement(el) };
  }
  if (direction === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
  else if (direction === 'bottom') window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  else if (direction === 'up') window.scrollBy({ top: -Math.abs(amount), behavior: 'smooth' });
  else window.scrollBy({ top: Math.abs(amount), behavior: 'smooth' });
  return { ok: true, direction };
}

/**
 * Navigate using SPA history API (same-origin) or hash/location.
 */
export function navigateDom({ url } = {}) {
  if (typeof window === 'undefined' || !url) return { error: 'Target URL/path is required.' };
  const target = String(url).trim();
  if (target.startsWith('#')) {
    window.location.hash = target;
    return { ok: true, url: window.location.href };
  }
  if (target.startsWith('/')) {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
    return { ok: true, url: window.location.href };
  }
  window.location.assign(target);
  return { ok: true, url: target };
}

/**
 * Read visible text content from the page or a specific CSS selector.
 */
export function readDomContent({ selector, maxChars = 3500 } = {}) {
  if (typeof document === 'undefined') return { text: '' };
  const node = selector ? document.querySelector(selector) : document.body;
  if (!node || isIgnored(node)) return { error: 'Target content node not found.' };

  const clone = node.cloneNode(true);
  clone.querySelectorAll?.('[data-assistant-ignore="true"], script, style').forEach((n) => n.remove());
  const text = cleanText(clone.textContent, maxChars);
  return { text };
}

/**
 * Built-in Gemini FunctionDeclarations for universal DOM + web search control.
 */
export function getBuiltinDeclarations({ enableWebSearch = true } = {}) {
  const decls = [
    {
      name: 'get_project_snapshot',
      description:
        'Inspect the current application UI: URL, headings, alerts, interactive controls (with aid handles), and registered app state.',
      parameters: {
        type: Type.OBJECT,
        properties: {},
      },
    },
    {
      name: 'click_element',
      description: 'Click a button, tab, link, checkbox, toggle, or menu item in the current project UI.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          aid: { type: Type.STRING, description: 'Element aid from get_project_snapshot (preferred).' },
          label: { type: Type.STRING, description: 'Visible text or aria-label of the control.' },
          selector: { type: Type.STRING, description: 'Optional CSS selector if aid/label unavailable.' },
        },
      },
    },
    {
      name: 'set_input_value',
      description: 'Set the value of an input, textarea, select dropdown, range slider, checkbox, or radio button.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          aid: { type: Type.STRING, description: 'Control aid from get_project_snapshot.' },
          label: { type: Type.STRING, description: 'Control label or placeholder.' },
          selector: { type: Type.STRING, description: 'Optional CSS selector.' },
          value: { type: Type.STRING, description: 'Value or option label to set.' },
          checked: { type: Type.BOOLEAN, description: 'For checkboxes or radios.' },
        },
      },
    },
    {
      name: 'scroll_page',
      description: 'Scroll the page or bring a specific UI element into view.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          direction: { type: Type.STRING, description: 'top | bottom | up | down' },
          amount: { type: Type.NUMBER, description: 'Pixels to scroll when direction is up/down.' },
          aid: { type: Type.STRING, description: 'Optional element aid to scroll into view.' },
          label: { type: Type.STRING, description: 'Optional element label to scroll into view.' },
        },
      },
    },
    {
      name: 'navigate_to',
      description: 'Navigate to a route path (e.g. /settings), hash (#admin), or URL.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          url: { type: Type.STRING, description: 'Path, hash, or URL to navigate to.' },
        },
        required: ['url'],
      },
    },
    {
      name: 'read_page_content',
      description: 'Read visible text content from the current page or a specific CSS selector.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          selector: { type: Type.STRING, description: 'Optional CSS selector to read.' },
        },
      },
    },
  ];

  if (enableWebSearch) {
    decls.push({
      name: 'web_search',
      description:
        'Search the live web using Google Search for external facts, documentation, news, or information not present in the app.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Search query.' },
        },
        required: ['query'],
      },
    });
  }

  return decls;
}
