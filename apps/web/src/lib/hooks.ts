"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api, ApiError, type User } from "./api";

const never = () => () => {};

/** False until the page's code has loaded: forms stay disabled until they can work. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);

function subscribeToHash(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

/** A value after `#` in the address (`#role=teacher`); `null` without one, `undefined` until the page has loaded. */
export const useLinkValue = (name: string) =>
  useSyncExternalStore<string | null | undefined>(
    subscribeToHash,
    () => new URLSearchParams(window.location.hash.slice(1)).get(name),
    () => undefined,
  );

/** The token in an email link. */
export const useLinkToken = () => useLinkValue("token");

/** Runs one request at a time and keeps its error. */
export function useRequest() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = useCallback(async (action: () => Promise<void>) => {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(problem);
    } finally {
      setPending(false);
    }
  }, []);
  return { pending, error, run };
}

type Loaded<T> = { state: "loading" } | { state: "ready"; data: T } | { state: "error"; error: unknown };

/** Loads something when the page opens. `reload()` loads it again; `set()` replaces it. */
export function useLoad<T>(path: string) {
  const [result, setResult] = useState<Loaded<T>>({ state: "loading" });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let current = true;
    api<T>("GET", path).then(
      (data) => current && setResult({ state: "ready", data }),
      (error: unknown) => current && setResult({ state: "error", error }),
    );
    return () => {
      current = false;
    };
  }, [path, round]);
  return {
    result,
    reload: useCallback(() => setRound((n) => n + 1), []),
    set: useCallback((data: T) => setResult({ state: "ready", data }), []),
  };
}

/**
 * Opens a page from scratch. Next.js keeps earlier pages alive in the background, so use this
 * whenever the person changes (sign in, up or out): nothing of one person may be left for the next.
 */
export const openFresh = (path: string) => window.location.assign(path);

export const useMe = () => useLoad<{ user: User }>("/me");
export const isSignedOut = (error: unknown) => error instanceof ApiError && error.status === 401;
