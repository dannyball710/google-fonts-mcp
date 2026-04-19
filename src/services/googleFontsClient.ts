import type {
  FontCapability,
  GoogleFontFamily,
  GoogleFontsListResponse,
  GoogleFontsQueryParams
} from "../types.js";

const GOOGLE_FONTS_API_URL = "https://www.googleapis.com/webfonts/v1/webfonts";

function normalizeUrl(url: string): string {
  return url.replace(/^http:\/\//i, "https://");
}

function normalizeFamily(family: GoogleFontFamily): GoogleFontFamily {
  const normalizedFiles = Object.fromEntries(
    Object.entries(family.files ?? {}).map(([variant, url]) => [variant, normalizeUrl(url)])
  );

  return {
    ...family,
    files: normalizedFiles,
    menu: normalizeUrl(family.menu)
  };
}

async function parseErrorResponse(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      error?: { code?: number; message?: string };
    };

    if (payload.error?.message) {
      return payload.error.message;
    }
  } catch {
    // Ignore JSON parse failures and fall back to status text.
  }

  return response.statusText || `HTTP ${response.status}`;
}

export class GoogleFontsClient {
  readonly #apiKey: string;

  constructor(apiKey: string) {
    this.#apiKey = apiKey;
  }

  async listFamilies(params: GoogleFontsQueryParams = {}): Promise<GoogleFontsListResponse> {
    const url = new URL(GOOGLE_FONTS_API_URL);
    url.searchParams.set("key", this.#apiKey);

    if (params.family) {
      url.searchParams.set("family", params.family);
    }

    if (params.subset) {
      url.searchParams.set("subset", params.subset);
    }

    if (params.category) {
      url.searchParams.set("category", params.category);
    }

    if (params.capability) {
      url.searchParams.set("capability", params.capability);
    }

    if (params.sort) {
      url.searchParams.set("sort", params.sort);
    }

    const response = await fetch(url, {
      headers: {
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(20_000)
    });

    if (!response.ok) {
      const message = await parseErrorResponse(response);
      throw new Error(
        `Google Fonts API request failed with ${response.status}: ${message}. Verify GOOGLE_FONTS_API_KEY and the supplied filters.`
      );
    }

    const payload = (await response.json()) as GoogleFontsListResponse;

    if (!Array.isArray(payload.items)) {
      throw new Error(
        "Google Fonts API returned an unexpected payload. Try the request again or inspect the API key permissions."
      );
    }

    return {
      ...payload,
      items: payload.items.map(normalizeFamily)
    };
  }

  async getFamily(family: string, capability?: FontCapability): Promise<GoogleFontFamily> {
    const response = await this.listFamilies({
      family,
      ...(capability ? { capability } : {})
    });
    const match = response.items.find(
      (item) => item.family.toLocaleLowerCase() === family.toLocaleLowerCase()
    );

    if (!match) {
      throw new Error(
        `No Google Fonts family matched "${family}". Use google_fonts_list_families to confirm the exact family name first.`
      );
    }

    return match;
  }
}