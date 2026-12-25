"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type Remote<Data> =
  | { status: "idle" | "loading" }
  | { status: "ready"; data: Data }
  | { status: "failed"; retry: () => void };

/** The latest answers, the last one asked for at the end. */
const requests = new Map<string, Promise<unknown>>();
/** Some answers are lists of hundreds of projects, which a small phone cannot keep forever. */
const MOST_KEPT = 30;

function load(url: string) {
  const known = requests.get(url);
  if (known) {
    requests.delete(url);
    requests.set(url, known);
    return known;
  }
  const request = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.json();
  });
  requests.set(url, request);
  if (requests.size > MOST_KEPT) requests.delete(requests.keys().next().value!);
  // A failure should be tried again, not remembered.
  request.catch(() => requests.delete(url));
  return request;
}

/** Reads JSON from our own server and keeps the latest answers. Pass null to wait. */
export function useRemote<Data>(url: string | null): Remote<Data> {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; data?: Data }>();
  const key = `${url}#${attempt}`;

  useEffect(() => {
    if (!url) return;
    let current = true;
    load(url).then(
      (data) => current && setAnswer({ key, data: data as Data }),
      () => current && setAnswer({ key }),
    );
    return () => {
      current = false;
    };
  }, [url, key]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  // The same one as long as nothing changes, so whatever is made of it can stay too.
  return useMemo((): Remote<Data> => {
    if (!url) return { status: "idle" };
    if (answer?.key !== key) return { status: "loading" };
    return answer.data === undefined ? { status: "failed", retry } : { status: "ready", data: answer.data };
  }, [url, key, answer, retry]);
}
