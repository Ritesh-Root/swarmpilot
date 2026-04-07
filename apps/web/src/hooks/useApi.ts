import { useEffect, useState, useCallback } from "react";
import type { AnalysisReport, ResearchReport } from "@swarmpilot/shared";
import { API_ROUTES } from "@swarmpilot/shared";

// ─── Generic fetch helper ──────────────────────────────────────

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// ─── Analysis ─────────────────────────────────────────────────

export async function createAnalysis(repoUrl: string): Promise<AnalysisReport> {
  return apiFetch<AnalysisReport>(API_ROUTES.CREATE_ANALYSIS, {
    method: "POST",
    body: JSON.stringify({ repoUrl }),
  });
}

export function useAnalysis(id: string | null) {
  const [data, setData] = useState<AnalysisReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const path = API_ROUTES.GET_ANALYSIS.replace(":id", id);
      const result = await apiFetch<AnalysisReport>(path);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}

export function useAnalysisList() {
  const [data, setData] = useState<AnalysisReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<AnalysisReport[]>(API_ROUTES.LIST_ANALYSES);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}

// ─── Research ─────────────────────────────────────────────────

export async function createResearch(query: string): Promise<ResearchReport> {
  return apiFetch<ResearchReport>(API_ROUTES.CREATE_RESEARCH, {
    method: "POST",
    body: JSON.stringify({ query }),
  });
}

export function useResearch(id: string | null) {
  const [data, setData] = useState<ResearchReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const path = API_ROUTES.GET_RESEARCH.replace(":id", id);
      const result = await apiFetch<ResearchReport>(path);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}

export function useResearchList() {
  const [data, setData] = useState<ResearchReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<ResearchReport[]>(API_ROUTES.LIST_RESEARCHES);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}
