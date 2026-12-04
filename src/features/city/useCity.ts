"use client";

import { useCallback, useEffect, useState } from "react";
import { CityPayload } from "@/lib/contracts/city";
import { CityNotPreparedError, loadStaticCity } from "./static-source";
import { loadLiveCity } from "./live-source";
import { getToken } from "./token-store";

export interface UseCityResult {
  payload: CityPayload | null;
  loading: boolean;
  error: string | null;
  notPrepared: boolean;
  source: "static" | "live" | null;
  refresh: () => void;
}

/**
 * 城市数据的唯一入口：
 * 1. 默认读静态快照（0 GitHub 请求）
 * 2. 未预生成且本地有 token → 直接实时生成
 * 3. 手动刷新且有 token → 实时刷新（100 仓库以内 1 次 GraphQL）
 */
export function useCity(login: string | null): UseCityResult {
  const [payload, setPayload] = useState<CityPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notPrepared, setNotPrepared] = useState(false);
  const [source, setSource] = useState<"static" | "live" | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;

    if (!login) {
      setPayload(null);
      setError(null);
      setNotPrepared(false);
      setSource(null);
      setLoading(false);
      return;
    }

    async function run() {
      setLoading(true);
      setError(null);
      setNotPrepared(false);
      const token = getToken();
      const wantsLive = nonce > 0 && Boolean(token);

      if (wantsLive && token) {
        try {
          const live = await loadLiveCity(login as string, token);
          if (!cancelled) {
            setPayload(live);
            setSource("live");
          }
        } catch (liveError) {
          if (!cancelled) {
            setError(liveError instanceof Error ? liveError.message : "实时刷新失败");
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      try {
        const staticPayload = await loadStaticCity(login as string);
        if (!cancelled) {
          setPayload(staticPayload);
          setSource("static");
        }
      } catch (staticError) {
        if (staticError instanceof CityNotPreparedError) {
          if (token) {
            try {
              const live = await loadLiveCity(login as string, token);
              if (!cancelled) {
                setPayload(live);
                setSource("live");
              }
            } catch (liveError) {
              if (!cancelled) {
                setError(liveError instanceof Error ? liveError.message : "实时生成失败");
              }
            }
          } else if (!cancelled) {
            setPayload(null);
            setNotPrepared(true);
            setSource(null);
          }
        } else if (!cancelled) {
          setError(staticError instanceof Error ? staticError.message : "城市数据读取失败");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [login, nonce]);

  const refresh = useCallback(() => {
    setNonce((value) => value + 1);
  }, []);

  return { payload, loading, error, notPrepared, source, refresh };
}
