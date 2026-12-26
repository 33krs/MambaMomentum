/// <reference types="vitest/jsdom" />
import "@testing-library/jest-dom/vitest";

// Node 26 can shadow jsdom storage with an undefined global.
if (!globalThis.localStorage) {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: jsdom.window.localStorage });
}
