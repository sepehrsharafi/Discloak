"use client";

import { useCallback, useEffect, useState } from "react";

export type Remote<Data> =
  | { status: "idle" | "loading" }
  | { status: "ready"; data: Data }
  | { status: "failed"; retry: () => void };

const requests = new Map<string, Promise<unknown>>();

function load(url: string) {
  const known = requests.get(url);
  if (known) return known;
  const request = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.json();
  });
  requests.set(url, request);
  // A failure should be tried again, not remembered.
  request.catch(() => requests.delete(url));
  return request;
}

/** Reads JSON from our own server and keeps it for the visit. Pass null to wait. */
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

  if (!url) return { status: "idle" };
  if (answer?.key !== key) return { status: "loading" };
  return answer.data === undefined ? { status: "failed", retry } : { status: "ready", data: answer.data };
}
