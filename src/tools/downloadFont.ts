import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { downloadFontFile } from "../services/downloadService.js";
import { GoogleFontsClient } from "../services/googleFontsClient.js";
import {
  DOWNLOAD_TARGETS,
  FONT_CAPABILITIES,
  RESPONSE_FORMATS,
  type DownloadResult,
  type ResponseFormat
} from "../types.js";

function textContent(text: string) {
  return [{ type: "text" as const, text }];
}

function formatMarkdown(result: DownloadResult, responseFormat: ResponseFormat): string {
  if (responseFormat === "json") {
    return JSON.stringify(result, null, 2);
  }

  const lines = [
    `# Downloaded ${result.family}`,
    "",
    `- Target: ${result.target}`,
    ...(result.variant ? [`- Variant: ${result.variant}`] : []),
    ...(result.capability ? [`- Capability: ${result.capability}`] : []),
    `- File name: ${result.file_name}`,
    `- File path: ${result.file_path}`,
    `- Temp directory: ${result.temp_directory}`,
    `- Source URL: ${result.download_url}`,
    `- From cache: ${result.from_cache ? "yes" : "no"}`
  ];

  return lines.join("\n");
}

export function registerDownloadFontTool(server: McpServer, client: GoogleFontsClient): void {
  server.registerTool(
    "google_fonts_download_font",
    {
      title: "Download Google Fonts File",
      description:
        "Download a Google Fonts variant or menu file into the system temp directory and return the absolute file path. The server resolves file URLs from official Google Fonts metadata instead of accepting arbitrary URLs.",
      inputSchema: {
        family: z
          .string()
          .min(1)
          .max(200)
          .describe("Exact Google Fonts family name to download from."),
        target: z
          .enum(DOWNLOAD_TARGETS)
          .default("variant")
          .describe("Download a family variant file or the menu file."),
        variant: z
          .string()
          .min(1)
          .max(100)
          .optional()
          .describe("Variant to download when target=variant. Defaults to regular or the first available variant."),
        capability: z
          .enum(FONT_CAPABILITIES)
          .optional()
          .describe("Optional capability filter. Use WOFF2 for compressed files or VF for variable font files."),
        response_format: z
          .enum(RESPONSE_FORMATS)
          .default("markdown")
          .describe("Use markdown for human-readable output or json for structured text output.")
      },
      outputSchema: {
        family: z.string(),
        target: z.enum(DOWNLOAD_TARGETS),
        variant: z.string().optional(),
        capability: z.enum(FONT_CAPABILITIES).optional(),
        download_url: z.string(),
        file_name: z.string(),
        file_path: z.string(),
        temp_directory: z.string(),
        from_cache: z.boolean()
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async ({ capability, family, response_format, target, variant }) => {
      try {
        const font = await client.getFamily(family, capability);
        const result = await downloadFontFile({
          font,
          target,
          ...(variant ? { variant } : {}),
          ...(capability ? { capability } : {})
        });

        return {
          content: textContent(formatMarkdown(result, response_format)),
          structuredContent: result
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: textContent(`Error downloading Google Fonts file: ${message}`)
        };
      }
    }
  );
}