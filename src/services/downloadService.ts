import { Buffer } from "node:buffer";
import { access, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type {
  DownloadResult,
  DownloadTarget,
  FontCapability,
  GoogleFontFamily
} from "../types.js";

const DOWNLOAD_ROOT = path.join(os.tmpdir(), "google-fonts-mcp");

function sanitizePathSegment(value: string): string {
  const sanitized = value
    .normalize("NFKD")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  return sanitized || "font";
}

function inferExtension(downloadUrl: string): string {
  const pathname = new URL(downloadUrl).pathname;
  const extension = path.extname(pathname);
  return extension || ".bin";
}

function resolveVariant(font: GoogleFontFamily, requestedVariant?: string): string {
  const availableVariants = Object.keys(font.files);

  if (!availableVariants.length) {
    throw new Error(
      `Google Fonts did not return downloadable files for "${font.family}". Try another capability or family.`
    );
  }

  if (requestedVariant) {
    const exactMatch = availableVariants.find((variant) => variant === requestedVariant);
    if (exactMatch) {
      return exactMatch;
    }

    const caseInsensitiveMatch = availableVariants.find(
      (variant) => variant.toLocaleLowerCase() === requestedVariant.toLocaleLowerCase()
    );
    if (caseInsensitiveMatch) {
      return caseInsensitiveMatch;
    }

    throw new Error(
      `Variant "${requestedVariant}" is not available for "${font.family}". Available variants: ${availableVariants.join(", ")}.`
    );
  }

  const defaultVariant = availableVariants.find((variant) => variant === "regular");
  const firstVariant = availableVariants[0];

  if (!firstVariant) {
    throw new Error(
      `Google Fonts did not return any usable variants for "${font.family}". Try another family.`
    );
  }

  return defaultVariant ?? firstVariant;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function downloadFontFile(options: {
  font: GoogleFontFamily;
  target: DownloadTarget;
  capability?: FontCapability;
  variant?: string;
}): Promise<DownloadResult> {
  const { font, target, capability } = options;

  if (capability === "VF" && !font.axes?.length) {
    throw new Error(
      `"${font.family}" does not expose variable font axes for capability=VF. Choose another family or remove the capability filter.`
    );
  }

  const selectedVariant = target === "variant" ? resolveVariant(font, options.variant) : undefined;
  const downloadUrl = target === "menu" ? font.menu : font.files[selectedVariant as string];

  if (!downloadUrl) {
    throw new Error(
      `Unable to resolve a download URL for "${font.family}". Try calling google_fonts_get_family to inspect the available files.`
    );
  }

  const extension = inferExtension(downloadUrl);
  const fileNameParts = [sanitizePathSegment(font.family)];

  if (capability) {
    fileNameParts.push(capability.toLowerCase());
  }

  fileNameParts.push(target === "menu" ? "menu" : sanitizePathSegment(selectedVariant as string));

  const directory = path.join(DOWNLOAD_ROOT, sanitizePathSegment(font.family));
  const fileName = `${fileNameParts.join("-")}${extension}`;
  const filePath = path.join(directory, fileName);

  await mkdir(directory, { recursive: true });

  if (await fileExists(filePath)) {
    return {
      family: font.family,
      target,
      ...(selectedVariant ? { variant: selectedVariant } : {}),
      ...(capability ? { capability } : {}),
      download_url: downloadUrl,
      file_name: fileName,
      file_path: filePath,
      temp_directory: directory,
      from_cache: true
    };
  }

  const response = await fetch(downloadUrl, {
    headers: {
      Accept: "*/*"
    },
    signal: AbortSignal.timeout(30_000)
  });

  if (!response.ok) {
    throw new Error(
      `Downloading the font file failed with ${response.status} ${response.statusText}. Try another variant or capability.`
    );
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(filePath, buffer);

  return {
    family: font.family,
    target,
    ...(selectedVariant ? { variant: selectedVariant } : {}),
    ...(capability ? { capability } : {}),
    download_url: downloadUrl,
    file_name: fileName,
    file_path: filePath,
    temp_directory: directory,
    from_cache: false
  };
}