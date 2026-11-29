import { GtinSchema, LanguageSchema, ProductObservationSchema } from "@kierratysappi/domain";
import { SortingResultSchema } from "@kierratysappi/recycling-engine/types";
import { z } from "zod";

/** Existing wire protocol. Add a new version rather than silently breaking this path. */
export const productLookupPath = "/v1/recycling/lookup";
export const productLookupMethod = "POST";
export const ProductLookupBodySchema = z
  .object({
    gtin: z.string().min(1).max(32),
    language: LanguageSchema.default("fi"),
  })
  .strict();

export const ProductLookupInputSchema = z.object({
  gtin: GtinSchema,
  country: z.literal("FI").default("FI"),
  language: LanguageSchema.default("fi"),
});
export type ProductLookupInput = z.infer<typeof ProductLookupInputSchema>;

const ProviderSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
});

const CacheMetadataSchema = z.object({
  hit: z.boolean(),
  storedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});

const ProductResultBaseSchema = z.object({
  gtin: GtinSchema,
  product: ProductObservationSchema,
  provider: ProviderSummarySchema,
  cache: CacheMetadataSchema,
});

export const ResolvedLookupSchema = ProductResultBaseSchema.extend({
  status: z.literal("resolved"),
  components: z
    .array(
      z.object({
        observation: ProductObservationSchema.shape.packagingComponents.element,
        sorting: SortingResultSchema,
      }),
    )
    .min(1),
});

export const PackagingMissingLookupSchema = ProductResultBaseSchema.extend({
  status: z.literal("packaging_missing"),
  missingFields: z.array(z.literal("packagingComponents")).min(1),
});

export const NotFoundLookupSchema = z.object({
  status: z.literal("not_found"),
  gtin: GtinSchema,
});

export const ProviderUnavailableLookupSchema = z.object({
  status: z.literal("provider_unavailable"),
  gtin: GtinSchema,
  retryable: z.boolean(),
});

export const ProductLookupResultSchema = z
  .discriminatedUnion("status", [
    ResolvedLookupSchema,
    PackagingMissingLookupSchema,
    NotFoundLookupSchema,
    ProviderUnavailableLookupSchema,
  ])
  .superRefine((result, ctx) => {
    if (result.status !== "resolved" && result.status !== "packaging_missing") return;
    if (result.gtin.padStart(14, "0") !== result.product.gtin.padStart(14, "0"))
      ctx.addIssue({ code: "custom", path: ["product", "gtin"], message: "Product GTIN mismatch" });
    const observations = result.product.packagingComponents;
    if (result.status === "packaging_missing") {
      if (observations.length)
        ctx.addIssue({ code: "custom", path: ["product"], message: "Unexpected packaging parts" });
      return;
    }
    // Compare parsed observations (schema-normalized order), not just labels or material.
    // A source, hazard flag or rule for another part must never be displayed as this one's.
    const byId = new Map(observations.map((part) => [part.id, part]));
    if (
      byId.size !== observations.length ||
      byId.size !== result.components.length ||
      !result.components.every(({ observation, sorting }) => {
        const part = byId.get(observation.id);
        return (
          part !== undefined &&
          sorting.componentId === observation.id &&
          JSON.stringify(part) === JSON.stringify(observation) &&
          byId.delete(observation.id)
        );
      })
    )
      ctx.addIssue({ code: "custom", path: ["components"], message: "Inconsistent part guidance" });
  });
export type ProductLookupResult = z.infer<typeof ProductLookupResultSchema>;
