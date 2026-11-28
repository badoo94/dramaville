import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  fetchDramaCatalogServer,
  fetchDramaDetailServer,
  fetchDramaEpisodesServer,
  searchDramasServer,
  testApiKeyServer,
} from "./dramabox.server";

const apiKeySchema = z.object({
  apiKey: z.string().max(256).optional(),
});

export const getDramaCatalog = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => apiKeySchema.parse(d ?? {}))
  .handler(async ({ data }) => fetchDramaCatalogServer(data.apiKey));

export const searchDramas = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ query: z.string().max(120), apiKey: z.string().max(256).optional() }).parse(d),
  )
  .handler(async ({ data }) => searchDramasServer(data.query, data.apiKey));

export const getDramaDetail = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ bookId: z.string().min(1).max(64), apiKey: z.string().max(256).optional() }).parse(d),
  )
  .handler(async ({ data }) => fetchDramaDetailServer(data.bookId, data.apiKey));

export const getDramaEpisodes = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ bookId: z.string().min(1).max(64), apiKey: z.string().max(256).optional() }).parse(d),
  )
  .handler(async ({ data }) => fetchDramaEpisodesServer(data.bookId, data.apiKey));

export const testDramaApiKey = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => apiKeySchema.parse(d ?? {}))
  .handler(async ({ data }) => testApiKeyServer(data.apiKey));