"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResponse } from "@/lib/api";
import type { Pagination } from "@/lib/types";

interface State<T> {
  key: string | null;
  data: T | null;
  pagination?: Pagination;
  error: Error | null;
}

// runs the fetcher whenever deps change, cancels old requests
export function useApi<T>(fetcher: (signal: AbortSignal) => Promise<ApiResponse<T>>, deps: unknown[]) {
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<State<T>>({ key: null, data: null, error: null });
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const key = `${JSON.stringify(deps)}#${reloadCount}`;

  useEffect(() => {
    const ctrl = new AbortController();
    fetcherRef
      .current(ctrl.signal)
      .then((res) => setState({ key, data: res.data, pagination: res.pagination, error: null }))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setState((s) => ({ ...s, key, error: err }));
      });
    return () => ctrl.abort();
  }, [key]);

  const refetch = useCallback(() => setReloadCount((n) => n + 1), []);
  const setData = useCallback((data: T) => setState((s) => ({ ...s, data })), []);

  return {
    data: state.data,
    pagination: state.pagination,
    error: state.key === key ? state.error : null,
    // still loading until the answer for the current deps comes back
    loading: state.key !== key,
    refetch,
    setData,
  };
}
