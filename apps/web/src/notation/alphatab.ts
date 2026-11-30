/**
 * The one place the app loads alphaTab. It is a dynamic import, so the
 * library (and its fonts) only download when a score is first shown, and
 * tests mock this module instead of alphaTab itself.
 */
export const loadAlphaTab = () => import('@coderline/alphatab');

export type AlphaTabModule = Awaited<ReturnType<typeof loadAlphaTab>>;
