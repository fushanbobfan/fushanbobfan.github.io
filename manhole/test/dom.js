// A small stand-in for the browser, enough to run the page script.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// What the page has done so far.
export const page = { frame: null, redraw: null, copied: 0, saves: 0, saved: null };

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '',
    children: [],
    dots: [],
    attributes: {},
    ...attrs,
    setAttribute: (name, value) => { el.attributes[name] = value; },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, ...event })),
    append: (...kids) => el.children.push(...kids),
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: el.width, height: el.height }),
    getContext: () => new Proxy({}, { get: (_, name) => (...args) => { if (name === 'arc') el.dots.push(args); }, set: () => true }),
  };
  return el;
}

export const byId = {};
for (const m of html.matchAll(/<\w+\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  byId[m[2]] = element({ value: (`${m[1]} ${m[3]}`.match(/\bvalue="([^"]*)"/) || [])[1] });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element({ click() { page.saves += 1; } }) };
globalThis.requestAnimationFrame = (fn) => { page.frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { page.frame = null; };

export const onWindow = {};
globalThis.addEventListener = (type, fn) => { onWindow[type] = fn; };
globalThis.location = { hash: '', href: 'page' };
globalThis.history = { replaceState: (_, __, hash) => { location.hash = hash; } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => { page.copied += 1; } } } });
globalThis.matchMedia = () => ({ matches: false, addEventListener: (_, fn) => { page.redraw = fn; } });
URL.createObjectURL = (blob) => {
  page.saved = blob;
  return 'blob:';
};
URL.revokeObjectURL = () => {};
