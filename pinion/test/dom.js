// A small stand-in for the browser, enough to run the page script.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// `arcs` keeps the circles that were drawn since somebody last emptied it.
export const page = { frame: null, redraw: null, arcs: [] };

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '',
    children: [],
    attributes: {},
    ...attrs,
    setAttribute: (name, value) => { el.attributes[name] = value; },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, ...event })),
    append: (...kids) => el.children.push(...kids),
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: el.width, height: el.height }),
    getContext: () => new Proxy({}, { get: (_, name) => (...args) => { if (name === 'arc') page.arcs.push(args); }, set: () => true }),
  };
  return el;
}

export const byId = {};
for (const m of html.matchAll(/<\w+\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const attrs = `${m[1]} ${m[3]}`;
  const read = (name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  byId[m[2]] = element({ value: read('value'), min: read('min'), max: read('max'), checked: /\bchecked\b/.test(attrs) });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
globalThis.requestAnimationFrame = (fn) => { page.frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { page.frame = null; };
globalThis.matchMedia = () => ({ matches: false, addEventListener: (_, fn) => { page.redraw = fn; } });
