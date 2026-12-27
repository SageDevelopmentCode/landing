"use client";

import { useCallback, useEffect, useState } from "react";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; cents: number; owedCents: number };
export type BankCash = State & { retry: () => void };

async function load(): Promise<State> {
  try {
    const res = await fetch("/api/mercury/accounts");
    if (!res.ok) return { status: "error" };
    const data = (await res.json()) as { totalCashAvailable: number; totalLiabilities: number };
    return { status: "ready", cents: Math.round(data.totalCashAvailable * 100), owedCents: Math.round(data.totalLiabilities * 100) };
  } catch {
    return { status: "error" };
  }
}

/** Live Mercury balance. Independent of the chosen period, and the page works without it. */
export function useBankCash(): BankCash {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let stale = false;
    void load().then((next) => {
      if (!stale) setState(next);
    });
    return () => {
      stale = true;
    };
  }, []);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void load().then(setState);
  }, []);

  return { ...state, retry };
}
