import '@testing-library/jest-dom';

// jsdom has no IndexedDB, nor the structuredClone its stand-in needs.
if (typeof window !== 'undefined') {
  const { serialize, deserialize } = require('node:v8');
  global.structuredClone ??= (value) => deserialize(serialize(value));
  require('fake-indexeddb/auto');
}

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// Node-environment suites (API routes) have no DOM.
if (typeof Element !== 'undefined' && !Element.prototype.scrollTo) {
  Element.prototype.scrollTo = () => {};
}
