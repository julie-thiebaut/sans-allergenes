import "@testing-library/jest-dom/vitest";

// Every media query answers "no match" by default, so components render their mobile layout.
// Always installed: recent jsdom 31 releases have a matchMedia of their own, which answers for
// a 1024px window, and the tests would silently switch to the desktop layout. This is
// intentionally a PLAIN function, not a vi.fn(): tests that need to simulate a specific viewport
// use vi.spyOn(window, "matchMedia"), which saves this plain function as the "original" — a bare
// vi.fn() here would instead get reset to returning undefined by another test file's
// vi.restoreAllMocks()/clearAllMocks().
function defaultMatchMedia(query: string): MediaQueryList {
  return {
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  configurable: true,
  value: defaultMatchMedia,
});
