#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { GoogleFontsClient } from "./services/googleFontsClient.js";
import { registerDownloadFontTool } from "./tools/downloadFont.js";
import { registerGetFamilyTool } from "./tools/getFamily.js";
import { registerListFamiliesTool } from "./tools/listFamilies.js";

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Set GOOGLE_FONTS_API_KEY before starting the server.`
    );
  }

  return value;
}

async function main(): Promise<void> {
  const apiKey = getRequiredEnv("GOOGLE_FONTS_API_KEY");
  const client = new GoogleFontsClient(apiKey);

  const server = new McpServer({
    name: "google-fonts-mcp-server",
    version: "0.1.0"
  });

  registerListFamiliesTool(server, client);
  registerGetFamilyTool(server, client);
  registerDownloadFontTool(server, client);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`google-fonts-mcp-server failed to start: ${message}\n`);
  process.exit(1);
});