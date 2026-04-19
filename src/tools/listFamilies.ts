import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { GoogleFontsClient } from "../services/googleFontsClient.js";
import {
  FONT_CAPABILITIES,
  FONT_CATEGORIES,
  FONT_SORTS,
  RESPONSE_FORMATS,
  type FontListItem,
  type PaginatedFontsResult,
  type ResponseFormat
} from "../types.js";

function textContent(text: string) {
  return [{ type: "text" as const, text }];
}

function matchesQuery(item: FontListItem, query: string): boolean {
  const normalizedQuery = query.toLocaleLowerCase();
  const haystack = [
    item.family,
    item.category,
    ...item.variants,
    ...item.subsets
  ]
    .join(" ")
    .toLocaleLowerCase();

  return haystack.includes(normalizedQuery);
}

function toListItem(family: {
  family: string;
  category: string;
  version: string;
  lastModified: string;
  variants: string[];
  subsets: string[];
  files: Record<string, string>;
  axes?: unknown[];
}): FontListItem {
  return {
    family: family.family,
    category: family.category,
    version: family.version,
    last_modified: family.lastModified,
    variants: family.variants,
    subsets: family.subsets,
    available_files: Object.keys(family.files),
    has_variable_axes: Boolean(family.axes?.length)
  };
}

function formatMarkdown(result: PaginatedFontsResult, responseFormat: ResponseFormat): string {
  if (responseFormat === "json") {
    return JSON.stringify(result, null, 2);
  }

  const lines = [
    "# Google Fonts Results",
    "",
    `- Total matches: ${result.total_count}`,
    `- Showing: ${result.count}`,
    `- Offset: ${result.offset}`,
    `- Limit: ${result.limit}`,
    ""
  ];

  if (!result.items.length) {
    lines.push("No font families matched the supplied filters.");
    return lines.join("\n");
  }

  for (const item of result.items) {
    lines.push(`## ${item.family}`);
    lines.push(`- Category: ${item.category}`);
    lines.push(`- Version: ${item.version}`);
    lines.push(`- Last modified: ${item.last_modified}`);
    lines.push(`- Variants: ${item.variants.join(", ")}`);
    lines.push(`- Subsets: ${item.subsets.join(", ")}`);
    lines.push(`- Variable axes: ${item.has_variable_axes ? "yes" : "no"}`);
    lines.push("");
  }

  if (result.has_more && result.next_offset !== undefined) {
    lines.push(`Next page offset: ${result.next_offset}`);
  }

  return lines.join("\n");
}

export function registerListFamiliesTool(server: McpServer, client: GoogleFontsClient): void {
  server.registerTool(
    "google_fonts_list_families",
    {
      title: "List Google Fonts Families",
      description:
        "List Google Fonts families with optional exact API filters and local text search. Supports category, subset, sort, WOFF2, and Variable Font capability filters.",
      inputSchema: {
        query: z
          .string()
          .min(1)
          .max(200)
          .optional()
          .describe("Optional local search across family, category, variant, and subset names."),
        family: z
          .string()
          .min(1)
          .max(200)
          .optional()
          .describe("Optional exact family filter passed to the Google Fonts API."),
        subset: z
          .string()
          .min(1)
          .max(100)
          .optional()
          .describe("Optional subset filter such as latin, cyrillic, or greek."),
        category: z
          .enum(FONT_CATEGORIES)
          .optional()
          .describe("Optional category filter."),
        capability: z
          .enum(FONT_CAPABILITIES)
          .optional()
          .describe("Optional Google Fonts capability filter: WOFF2 or VF."),
        sort: z
          .enum(FONT_SORTS)
          .optional()
          .describe("Optional Google Fonts sort order."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .default(20)
          .describe("Maximum number of families to return."),
        offset: z
          .number()
          .int()
          .min(0)
          .default(0)
          .describe("Zero-based offset for local pagination."),
        response_format: z
          .enum(RESPONSE_FORMATS)
          .default("markdown")
          .describe("Use markdown for human-readable output or json for structured text output.")
      },
      outputSchema: {
        total_count: z.number(),
        count: z.number(),
        offset: z.number(),
        limit: z.number(),
        has_more: z.boolean(),
        next_offset: z.number().optional(),
        items: z.array(
          z.object({
            family: z.string(),
            category: z.string(),
            version: z.string(),
            last_modified: z.string(),
            variants: z.array(z.string()),
            subsets: z.array(z.string()),
            available_files: z.array(z.string()),
            has_variable_axes: z.boolean()
          })
        )
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async ({ capability, category, family, limit, offset, query, response_format, sort, subset }) => {
      try {
        const response = await client.listFamilies({
          ...(family ? { family } : {}),
          ...(subset ? { subset } : {}),
          ...(category ? { category } : {}),
          ...(capability ? { capability } : {}),
          ...(sort ? { sort } : {})
        });

        const filteredItems = response.items
          .map(toListItem)
          .filter((item) => (query ? matchesQuery(item, query) : true));

        const page = filteredItems.slice(offset, offset + limit);
        const result: PaginatedFontsResult = {
          total_count: filteredItems.length,
          count: page.length,
          offset,
          limit,
          has_more: offset + page.length < filteredItems.length,
          ...(offset + page.length < filteredItems.length ? { next_offset: offset + page.length } : {}),
          items: page
        };

        return {
          content: textContent(formatMarkdown(result, response_format)),
          structuredContent: result
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: textContent(`Error listing Google Fonts families: ${message}`)
        };
      }
    }
  );
}