export const FONT_CATEGORIES = [
  "serif",
  "sans-serif",
  "monospace",
  "display",
  "handwriting"
] as const;

export const FONT_CAPABILITIES = ["VF", "WOFF2"] as const;

export const FONT_SORTS = [
  "alpha",
  "date",
  "popularity",
  "style",
  "trending"
] as const;

export const RESPONSE_FORMATS = ["markdown", "json"] as const;

export const DOWNLOAD_TARGETS = ["variant", "menu"] as const;

export type FontCategory = (typeof FONT_CATEGORIES)[number];
export type FontCapability = (typeof FONT_CAPABILITIES)[number];
export type FontSort = (typeof FONT_SORTS)[number];
export type ResponseFormat = (typeof RESPONSE_FORMATS)[number];
export type DownloadTarget = (typeof DOWNLOAD_TARGETS)[number];

export interface GoogleFontsAxis {
  tag: string;
  start: number;
  end: number;
}

export interface GoogleFontsTag {
  name?: string;
  tag?: string;
  weight: number;
}

export interface GoogleFontFamily {
  kind: string;
  family: string;
  variants: string[];
  subsets: string[];
  version: string;
  lastModified: string;
  files: Record<string, string>;
  category: string;
  menu: string;
  axes?: GoogleFontsAxis[];
  tags?: GoogleFontsTag[];
  color_capabilities?: string[];
}

export interface GoogleFontsListResponse {
  kind: string;
  items: GoogleFontFamily[];
}

export interface GoogleFontsQueryParams {
  family?: string;
  subset?: string;
  category?: FontCategory;
  capability?: FontCapability;
  sort?: FontSort;
}

export interface FontListItem {
  [key: string]: unknown;
  family: string;
  category: string;
  version: string;
  last_modified: string;
  variants: string[];
  subsets: string[];
  available_files: string[];
  has_variable_axes: boolean;
}

export interface PaginatedFontsResult {
  [key: string]: unknown;
  total_count: number;
  count: number;
  offset: number;
  limit: number;
  has_more: boolean;
  next_offset?: number;
  items: FontListItem[];
}

export interface FontFamilyDetail {
  [key: string]: unknown;
  family: string;
  category: string;
  version: string;
  last_modified: string;
  variants: string[];
  subsets: string[];
  menu_url: string;
  files: Record<string, string>;
  axes?: GoogleFontsAxis[];
  tags?: GoogleFontsTag[];
  color_capabilities?: string[];
}

export interface DownloadResult {
  [key: string]: unknown;
  family: string;
  target: DownloadTarget;
  variant?: string;
  capability?: FontCapability;
  download_url: string;
  file_name: string;
  file_path: string;
  temp_directory: string;
  from_cache: boolean;
}