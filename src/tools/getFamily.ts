import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { GoogleFontsClient } from "../services/googleFontsClient.js";
import {
  FONT_CAPABILITIES,
  RESPONSE_FORMATS,
  type FontFamilyDetail,
  type ResponseFormat
} from "../types.js";

function textContent(text: string) {
  return [{ type: "text" as const, text }];
}

function formatMarkdown(result: FontFamilyDetail, responseFormat: ResponseFormat): string {
  if (responseFormat === "json") {
    return JSON.stringify(result, null, 2);
  }

  const lines = [
    `# ${result.family}`,
    "",
    `- Category: ${result.category}`,
    `- Version: ${result.version}`,
    `- Last modified: ${result.last_modified}`,
    `- Variants: ${result.variants.join(", ")}`,
    `- Subsets: ${result.subsets.join(", ")}`,
    `- Menu URL: ${result.menu_url}`,
    "",
    "## Files"
  ];

  for (const [variant, url] of Object.entries(result.files)) {
    lines.push(`- ${variant}: ${url}`);
  }

  if (result.axes?.length) {
    lines.push("", "## Variable Axes");
    for (const axis of result.axes) {
      lines.push(`- ${axis.tag}: ${axis.start} -> ${axis.end}`);
    }
  }

  if (result.tags?.length) {
    lines.push("", "## Tags");
    for (const tag of result.tags) {
      lines.push(`- ${(tag.name ?? tag.tag ?? "tag")}: ${tag.weight}`);
    }
  }

  if (result.color_capabilities?.length) {
    lines.push("", `Color capabilities: ${result.color_capabilities.join(", ")}`);
  }

  return lines.join("\n");
}

export function registerGetFamilyTool(server: McpServer, client: GoogleFontsClient): void {
  server.registerTool(
    "google_fonts_get_family",
    {
      title: "Get Google Fonts Family",
      description:
        "Get complete metadata for one exact Google Fonts family, including variants, subsets, downloadable file URLs, menu URL, and optional variable font axes.",
      inputSchema: {
        family: z
          .string()
          .min(1)
          .max(200)
          .describe("Exact Google Fonts family name, for example Roboto or Noto Sans Display."),
        capability: z
          .enum(FONT_CAPABILITIES)
          .optional()
          .describe("Optional capability filter. Use VF for variable fonts or WOFF2 for compressed files."),
        response_format: z
          .enum(RESPONSE_FORMATS)
          .default("markdown")
          .describe("Use markdown for human-readable output or json for structured text output.")
      },
      outputSchema: {
        family: z.string(),
        category: z.string(),
        version: z.string(),
        last_modified: z.string(),
        variants: z.array(z.string()),
        subsets: z.array(z.string()),
        menu_url: z.string(),
        files: z.record(z.string(), z.string()),
        axes: z
          .array(
            z.object({
              tag: z.string(),
              start: z.number(),
              end: z.number()
            })
          )
          .optional(),
        tags: z
          .array(
            z.object({
              name: z.string().optional(),
              tag: z.string().optional(),
              weight: z.number()
            })
          )
          .optional(),
        color_capabilities: z.array(z.string()).optional()
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async ({ capability, family, response_format }) => {
      try {
        const font = await client.getFamily(family, capability);
        const result: FontFamilyDetail = {
          family: font.family,
          category: font.category,
          version: font.version,
          last_modified: font.lastModified,
          variants: font.variants,
          subsets: font.subsets,
          menu_url: font.menu,
          files: font.files,
          ...(font.axes?.length ? { axes: font.axes } : {}),
          ...(font.tags?.length ? { tags: font.tags } : {}),
          ...(font.color_capabilities?.length
            ? { color_capabilities: font.color_capabilities }
            : {})
        };

        return {
          content: textContent(formatMarkdown(result, response_format)),
          structuredContent: result
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: textContent(`Error getting Google Fonts family: ${message}`)
        };
      }
    }
  );
}