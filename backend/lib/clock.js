import { isProduction } from "../config.js";

let testClock = null;

export function setTestClock(dateOrFn) {
  if (isProduction) {
    throw new Error("Test clock overrides are disabled in production");
  }
  testClock = dateOrFn;
}

export function clearTestClock() {
  testClock = null;
}

export function now() {
  if (testClock !== null) {
    const value = typeof testClock === "function" ? testClock() : testClock;
    return value instanceof Date ? value : new Date(value);
  }
  return new Date();
}

export function hasTestClock() {
  return testClock !== null;
}
