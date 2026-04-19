# google-fonts-mcp

TypeScript MCP server for querying Google Fonts metadata and downloading font files into the system temp directory.

## Features

- List Google Fonts families with official API filters for `family`, `subset`, `category`, `sort`, and `capability`.
- Get full metadata for one family, including variants, subsets, menu URL, downloadable file URLs, and variable font axes when available.
- Download a variant file or menu file into the system temp directory and return the absolute file path.
- Support `WOFF2` and `VF` capability lookups through the Google Fonts Developer API.

> [!NOTE]
> Downloaded files are written under the system temp area, in a `google-fonts-mcp` subdirectory. The download tool returns the absolute path so the MCP client can use the file immediately.

## Requirements

- Node.js 22 or newer
- A Google Fonts Developer API key

Google Fonts Developer API documentation: https://developers.google.com/fonts/docs/developer_api

## MCP Configuration

Use this MCP server in a stdio-compatible client with the following configuration:

```json
"google-fonts-mcp": {
  "command": "npx",
  "args": [
    "-y",
    "github:dannyball710/google-fonts-mcp"
  ],
  "env": {
    "GOOGLE_FONTS_API_KEY": "YOUR_API_KEY"
  },
  "type": "stdio"
}
```

## Tools

### google_fonts_list_families

Lists font families with local pagination and optional filters.

Inputs:

- `query`: optional text search across family, category, variant, and subset names
- `family`: optional exact family filter passed to the Google Fonts API
- `subset`: optional subset filter such as `latin` or `greek`
- `category`: one of `serif`, `sans-serif`, `monospace`, `display`, `handwriting`
- `sort`: one of `alpha`, `date`, `popularity`, `style`, `trending`
- `capability`: optional `WOFF2` or `VF`
- `limit`, `offset`
- `response_format`: `markdown` or `json`

### google_fonts_get_family

Returns full metadata for one exact family.

Inputs:

- `family`: exact family name
- `capability`: optional `WOFF2` or `VF`
- `response_format`: `markdown` or `json`

### google_fonts_download_font

Downloads a Google-hosted font file into the system temp directory.

Inputs:

- `family`: exact family name
- `target`: `variant` or `menu`
- `variant`: optional when `target=variant`; defaults to `regular` if available
- `capability`: optional `WOFF2` or `VF`
- `response_format`: `markdown` or `json`

## Local Development

Install dependencies:

```bash
npm install
```

Build the server:

```bash
npm run build
```

Start the compiled server:

```bash
node dist/index.js
```

Because this is a stdio server, it is usually started by an MCP client or the MCP Inspector instead of being run directly in a terminal.