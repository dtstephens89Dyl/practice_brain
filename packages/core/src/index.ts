/**
 * Public API of @practice-brain/core.
 *
 * Everything the web app (and a later Expo app) uses from core is exported
 * here. Core stays pure: no React, no Dexie, no DOM or browser APIs, and no
 * Date.now() or Math.random(). Lint enforces this.
 */

export const APP_NAME = "Practice Brain";

export * from "./model";
export * from "./records";
export * from "./repository";
export { createMemoryRepositories } from "./memory-repository";
export * from "./random";
export * from "./generator";
export * from "./staleness";
export * from "./items";
export * from "./library";
export * from "./session";
export * from "./logging";
export * from "./tempo";
export * from "./resume";
export * from "./progress";
export * from "./practiceTime";
export * from "./progressTable";
export * from "./typeBreakdown";
export * from "./spots";
export * from "./wrapup";
export * from "./scoreFiles";
export * from "./scales";
export * from "./keys";
export * from "./tags";
export * from "./genres";
export * from "./backup";
export * from "./reflection";
export * from "./guardrails";
export * from "./memory";
export * from "./review";
export * from "./filters";
export * from "./chart";
export * from "./chordDiagrams";
export * from "./chartImport";
