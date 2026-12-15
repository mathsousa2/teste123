// Persister assíncrono do React Query usando IndexedDB (idb-keyval).
// Guarda cache de leitura pra abrir OFFLINE mostrando os últimos dados.
// Não usa localStorage (dados podem ser grandes).

import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get, set, del } from "idb-keyval";

const noopStorage = {
  getItem: async (_k: string) => null,
  setItem: async (_k: string, _v: string) => {},
  removeItem: async (_k: string) => {},
};

const idbStorage =
  typeof window !== "undefined" && typeof indexedDB !== "undefined"
    ? {
        getItem: (key: string) => get<string>(key).then((v) => v ?? null),
        setItem: (key: string, value: string) => set(key, value).then(() => undefined),
        removeItem: (key: string) => del(key).then(() => undefined),
      }
    : noopStorage;

export const queryPersister = createAsyncStoragePersister({
  storage: idbStorage,
  key: "m4-rq-cache-v1",
  throttleTime: 1000,
});

// buster = versão do build. Em cada deploy vira uma string nova,
// invalidando o cache persistido pra evitar rehidratar dados incompatíveis.
export const persistBuster =
  (typeof import.meta !== "undefined" &&
    ((import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_BUILD_ID as string | undefined)) ||
  "m4-build-1";
