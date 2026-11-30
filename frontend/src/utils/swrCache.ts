'use client';

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_ENTRIES = 120;
const DEFAULT_STALE_TIME_MS = 30_000;

/**
 * Obtiene un valor en memoria si existe e indica si sigue dentro de su ventana fresca.
 */
export function getCachedData<T>(
  key: string,
  ttlMs = DEFAULT_STALE_TIME_MS
): { data: T; isFresh: boolean } | null {
  const entry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  const age = Date.now() - entry.updatedAt;
  return {
    data: entry.data,
    isFresh: age < ttlMs,
  };
}

/**
 * Almacena datos en caché ligera LRU en memoria.
 */
export function setCachedData<T>(key: string, data: T): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES && !memoryCache.has(key)) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, { data, updatedAt: Date.now() });
}

/**
 * Invalida toda la caché o únicamente las claves que coincidan con un prefijo de ruta.
 */
export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

export interface SwrFetchOptions<T> {
  signal?: AbortSignal;
  onCacheHit?: (cachedData: T) => void;
  bypassCache?: boolean;
  cacheTtlMs?: number;
}

/**
 * Fetch con patrón stale-while-revalidate (SWR) y cancelación vía AbortController.
 * Entrega inmediatamente datos en caché (si existen) antes de revalidar en red.
 */
export async function swrFetchJson<T>(
  url: string,
  options: SwrFetchOptions<T> = {}
): Promise<T> {
  const { signal, onCacheHit, bypassCache = false, cacheTtlMs = DEFAULT_STALE_TIME_MS } = options;

  if (!bypassCache) {
    const cached = getCachedData<T>(url, cacheTtlMs);
    if (cached && onCacheHit) {
      onCacheHit(cached.data);
    }
  }

  const res = await fetch(url, { signal });
  if (!res.ok) {
    let errMsg = `Error HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error) errMsg = errBody.error;
      else if (errBody?.message) errMsg = errBody.message;
    } catch {
      // Ignorar si la respuesta de error no es JSON válido
    }
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const freshData = (await res.json()) as T;
  setCachedData<T>(url, freshData);
  return freshData;
}

/**
 * Precarga silenciosa en caché para enlaces del menú al hacer hover.
 */
export function prefetchApi(url: string): void {
  if (typeof window === 'undefined') return;
  const cached = getCachedData(url, 20_000);
  if (cached?.isFresh) return;

  fetch(url)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data !== null) {
        setCachedData(url, data);
      }
    })
    .catch(() => {
      // Ignorar silenciosamente fallos de prefetch
    });
}
