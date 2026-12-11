// ============================================================================
// A small stand-in browser for headless tests: a canvas 2D context that accepts
// every call, and a document/window whose elements keep what is written to
// them. Queries for anything else find nothing, so HUD and menu code runs
// instead of throwing.
// ============================================================================

export function createCanvasMock() {
  const gradientStub = { addColorStop() {} };
  return new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return (text) => ({ width: String(text || '').length * 7 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradientStub;
      if (prop === 'getImageData' || prop === 'createImageData') {
        return (x, y, w = 1, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h) * 4) });
      }
      return () => {};
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    }
  });
}

function makeElement(tag = 'div', id = '') {
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(),
    id,
    style: { setProperty() {}, removeProperty() {} },
    dataset: {},
    textContent: '',
    innerText: '',
    _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v); if (!this._html) this.children.length = 0; },
    get options() { return this.children; },
    get firstChild() { return this.children[0] || null; },
    value: '',
    checked: false,
    disabled: false,
    hidden: false,
    children: [],
    childNodes: [],
    parentNode: null,
    width: 1280,
    height: 720,
    clientWidth: 1280,
    clientHeight: 720,
    offsetWidth: 1280,
    offsetHeight: 720,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (x) => classes.has(x),
      toggle: (x, force) => {
        const on = force === undefined ? !classes.has(x) : Boolean(force);
        if (on) classes.add(x);
        else classes.delete(x);
        return on;
      }
    },
    setAttribute(k, v) { this[`attr:${k}`] = String(v); },
    getAttribute(k) { return this[`attr:${k}`] ?? null; },
    removeAttribute(k) { delete this[`attr:${k}`]; },
    hasAttribute(k) { return `attr:${k}` in this; },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    appendChild(child) { this.children.push(child); if (child) child.parentNode = this; return child; },
    append(...nodes) { for (const n of nodes) this.appendChild(n); },
    prepend(...nodes) { for (const n of nodes) this.appendChild(n); },
    insertBefore(child) { return this.appendChild(child); },
    removeChild(child) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); return child; },
    replaceChildren(...nodes) { this.children.length = 0; for (const n of nodes) this.appendChild(n); },
    remove() { this.parentNode?.removeChild?.(this); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    contains() { return false; },
    focus() {},
    blur() {},
    click() {},
    getContext: () => createCanvasMock(),
    getBoundingClientRect: () => ({ left: 0, top: 0, x: 0, y: 0, width: 1280, height: 720, right: 1280, bottom: 720 })
  };
  return el;
}

/** Installs the stand-in DOM unless a real or test one is already there. */
export function installStubDom() {
  if (typeof globalThis.document !== 'undefined') return false;
  const byId = new Map();
  const body = makeElement('body');
  globalThis.document = {
    body,
    documentElement: makeElement('html'),
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, makeElement('div', id));
      return byId.get(id);
    },
    createElement: (tag) => makeElement(tag),
    createElementNS: (_ns, tag) => makeElement(tag),
    createTextNode: (text) => ({ textContent: String(text) }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
    hidden: false,
    visibilityState: 'visible'
  };
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
    globalThis.innerWidth = 1280;
    globalThis.innerHeight = 720;
    globalThis.devicePixelRatio = 1;
  }
  globalThis.addEventListener ??= () => {};
  globalThis.removeEventListener ??= () => {};
  globalThis.requestAnimationFrame ??= () => 0;
  globalThis.cancelAnimationFrame ??= () => {};
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  return true;
}

