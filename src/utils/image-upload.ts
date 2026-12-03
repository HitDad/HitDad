export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export interface PickedImageAssetInput {
  uri?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  base64?: string | null;
}

export type ImageValidationResult =
  | { ok: true; dataUri: string; mimeType: AllowedImageMime; byteLength: number }
  | { ok: false; error: string };

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Uint8Array(256).fill(255);
for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
  BASE64_LOOKUP[BASE64_ALPHABET.charCodeAt(i)] = i;
}

const EXTENSION_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jpe: 'image/jpeg',
  jfif: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  svgz: 'image/svg+xml',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  avif: 'image/avif',
  apng: 'image/apng',
  jxl: 'image/jxl',
  tga: 'image/x-tga',
  psd: 'image/vnd.adobe.photoshop',
  raw: 'image/x-raw',
  dng: 'image/x-adobe-dng',
  cr2: 'image/x-canon-cr2',
  nef: 'image/x-nikon-nef',
  xcf: 'image/x-xcf',
  eps: 'application/postscript',
  ai: 'application/postscript',
  html: 'text/html',
  htm: 'text/html',
  shtml: 'text/html',
  xhtml: 'application/xhtml+xml',
  xml: 'application/xml',
  pdf: 'application/pdf',
  txt: 'text/plain',
  rtf: 'application/rtf',
  md: 'text/markdown',
  csv: 'text/csv',
  json: 'application/json',
  js: 'application/javascript',
  css: 'text/css',
  php: 'application/x-httpd-php',
  phtml: 'application/x-httpd-php',
  mjs: 'application/javascript',
  cjs: 'application/javascript',
  ts: 'text/typescript',
  tsx: 'text/typescript',
  jsx: 'text/javascript',
  py: 'text/x-python',
  sh: 'application/x-sh',
  bat: 'application/x-msdos-program',
  cmd: 'application/x-msdos-program',
  ps1: 'application/x-powershell',
  yaml: 'application/yaml',
  yml: 'application/yaml',
  sql: 'application/sql',
  wasm: 'application/wasm',
  bin: 'application/octet-stream',
  exe: 'application/octet-stream',
  apk: 'application/vnd.android.package-archive',
  zip: 'application/zip',
  tar: 'application/x-tar',
  gz: 'application/gzip',
  rar: 'application/vnd.rar',
  '7z': 'application/x-7z-compressed',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
};

type Base64DecodeResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; reason: 'empty' | 'invalid' }
  | { ok: false; reason: 'too_large'; decodedLength: number };

function lookupBase64Code(charCode: number): number {
  return charCode < 256 ? BASE64_LOOKUP[charCode]! : 255;
}

/**
 * Strictly validates standard RFC 4648 Base64 (non-empty, length % 4 === 0,
 * valid alphabet and trailing `=`/`==` padding only) and decodes to `Uint8Array`
 * using pure JS compatible with both React Native Hermes and Node.
 */
function decodeStrictBase64(cleanBase64: string, maxBytes: number): Base64DecodeResult {
  const len = cleanBase64.length;
  if (len === 0) {
    return { ok: false, reason: 'empty' };
  }
  if (len % 4 !== 0) {
    return { ok: false, reason: 'invalid' };
  }

  let padding = 0;
  if (cleanBase64.charCodeAt(len - 1) === 61 /* '=' */) {
    padding = cleanBase64.charCodeAt(len - 2) === 61 /* '=' */ ? 2 : 1;
  }

  const decodedLength = (len / 4) * 3 - padding;
  if (decodedLength <= 0) {
    return { ok: false, reason: 'invalid' };
  }

  const tooLarge = decodedLength > maxBytes;
  const output = tooLarge ? null : new Uint8Array(decodedLength);
  let outIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const v0 = lookupBase64Code(cleanBase64.charCodeAt(i));
    const v1 = lookupBase64Code(cleanBase64.charCodeAt(i + 1));
    if (v0 === 255 || v1 === 255) {
      return { ok: false, reason: 'invalid' };
    }

    const isLastGroup = i === len - 4;
    if (isLastGroup && padding === 2) {
      if ((v1 & 0x0f) !== 0) return { ok: false, reason: 'invalid' };
      if (output) {
        output[outIdx++] = (v0 << 2) | (v1 >> 4);
      }
      break;
    }

    const v2 = lookupBase64Code(cleanBase64.charCodeAt(i + 2));
    if (v2 === 255) {
      return { ok: false, reason: 'invalid' };
    }

    if (isLastGroup && padding === 1) {
      if ((v2 & 0x03) !== 0) return { ok: false, reason: 'invalid' };
      if (output) {
        output[outIdx++] = (v0 << 2) | (v1 >> 4);
        output[outIdx++] = ((v1 & 0x0f) << 4) | (v2 >> 2);
      }
      break;
    }

    const v3 = lookupBase64Code(cleanBase64.charCodeAt(i + 3));
    if (v3 === 255) {
      return { ok: false, reason: 'invalid' };
    }

    if (output) {
      output[outIdx++] = (v0 << 2) | (v1 >> 4);
      output[outIdx++] = ((v1 & 0x0f) << 4) | (v2 >> 2);
      output[outIdx++] = ((v2 & 0x03) << 6) | v3;
    }
  }

  if (tooLarge || !output) {
    return { ok: false, reason: 'too_large', decodedLength };
  }

  return { ok: true, bytes: output };
}

function normalizeMimeType(rawMime: string | null | undefined): string | null {
  if (!rawMime) return null;
  const cleaned = rawMime.trim().toLowerCase().split(';')[0]?.trim();
  if (!cleaned) return null;
  if (cleaned === 'image/jpg') return 'image/jpeg';
  return cleaned;
}

function inferMimeFromExtension(pathOrName: string | null | undefined): string | null {
  if (!pathOrName || /^data:/i.test(pathOrName.trim())) return null;
  const clean = pathOrName.split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!clean) return null;
  const lastSlash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'));
  const baseName = lastSlash >= 0 ? clean.slice(lastSlash + 1) : clean;
  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === baseName.length - 1) return null;
  const ext = baseName.slice(dotIdx + 1).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? null;
}

function parseDataUri(
  value: string,
): { mimeType: string | null; isBase64: boolean; payload: string } | null {
  const trimmed = value.trim();
  if (!/^data:/i.test(trimmed)) return null;
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx < 0) {
    return { mimeType: null, isBase64: false, payload: '' };
  }
  const header = trimmed.slice(5, commaIdx);
  const parts = header.split(';').map((part) => part.trim());

  let isBase64 = false;
  let rawMime: string | null = null;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i] ?? '';
    if (!part) continue;
    if (part.toLowerCase() === 'base64') {
      if (i === parts.length - 1) {
        isBase64 = true;
      }
    } else if (i === 0 && !part.includes('=')) {
      rawMime = part;
    }
  }

  return {
    mimeType: normalizeMimeType(rawMime),
    isBase64,
    payload: trimmed.slice(commaIdx + 1),
  };
}

/**
 * Sniffs actual decoded image magic bytes for PNG, JPEG, and WebP.
 * - PNG: `89 50 4E 47 0D 0A 1A 0A`
 * - JPEG: `FF D8 FF`
 * - WebP: `RIFF....WEBP`
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

/** Calculates exact decoded byte size of a valid Base64 string (returns 0 if empty or invalid). */
export function getBase64ByteLength(base64: string): number {
  const clean = base64.replace(/\s+/g, '');
  const result = decodeStrictBase64(clean, 0);
  if (result.ok) return result.bytes.byteLength;
  if (result.reason === 'too_large') return result.decodedLength;
  return 0;
}

/**
 * Validates that a picked image has valid Base64 content, decodes to PNG/JPEG/WebP magic bytes
 * matching any supplied MIME/header/extension metadata, and is between 1 byte and 2 MiB
 * (`2 * 1024 * 1024` bytes) before constructing a `data:<detectedMime>;base64,<cleanBase64>` URI.
 */
export function validateAndBuildImageDataUri(asset: PickedImageAssetInput): ImageValidationResult {
  if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Ảnh vượt quá dung lượng tối đa 2 MB. Vui lòng chọn ảnh nhỏ hơn.' };
  }

  const declaredMimes: string[] = [];
  const assetMime = normalizeMimeType(asset.mimeType);
  if (assetMime) declaredMimes.push(assetMime);

  const fileNameMime = inferMimeFromExtension(asset.fileName);
  if (fileNameMime) declaredMimes.push(fileNameMime);

  const uriExtMime = inferMimeFromExtension(asset.uri);
  if (uriExtMime) declaredMimes.push(uriExtMime);

  let rawBase64 = '';
  const trimmedBase64Input = asset.base64?.trim() ?? '';
  if (trimmedBase64Input) {
    const parsedBase64Uri = parseDataUri(trimmedBase64Input);
    if (parsedBase64Uri) {
      if (!parsedBase64Uri.isBase64) {
        return { ok: false, error: 'Dữ liệu ảnh Base64 không hợp lệ.' };
      }
      if (parsedBase64Uri.mimeType) declaredMimes.push(parsedBase64Uri.mimeType);
      rawBase64 = parsedBase64Uri.payload;
    } else {
      rawBase64 = trimmedBase64Input;
    }
  }

  const trimmedUriInput = asset.uri?.trim() ?? '';
  if (trimmedUriInput) {
    const parsedUri = parseDataUri(trimmedUriInput);
    if (parsedUri) {
      if (!parsedUri.isBase64) {
        return { ok: false, error: 'Dữ liệu ảnh Base64 không hợp lệ.' };
      }
      if (parsedUri.mimeType) declaredMimes.push(parsedUri.mimeType);
      if (!rawBase64) {
        rawBase64 = parsedUri.payload;
      }
    }
  }

  const cleanBase64 = rawBase64.replace(/\s+/g, '');
  if (!cleanBase64) {
    return { ok: false, error: 'Không thể đọc dữ liệu ảnh đã chọn. Vui lòng thử ảnh khác.' };
  }

  const decoded = decodeStrictBase64(cleanBase64, MAX_IMAGE_BYTES);
  if (!decoded.ok) {
    if (decoded.reason === 'too_large') {
      return { ok: false, error: 'Ảnh vượt quá dung lượng tối đa 2 MB. Vui lòng chọn ảnh nhỏ hơn.' };
    }
    return { ok: false, error: 'Dữ liệu ảnh Base64 không hợp lệ.' };
  }

  if (decoded.bytes.byteLength <= 0) {
    return { ok: false, error: 'Dữ liệu ảnh không hợp lệ.' };
  }
  if (decoded.bytes.byteLength > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Ảnh vượt quá dung lượng tối đa 2 MB. Vui lòng chọn ảnh nhỏ hơn.' };
  }

  const detectedMime = detectImageMimeFromBytes(decoded.bytes);
  if (!detectedMime) {
    return { ok: false, error: 'Chỉ chấp nhận ảnh định dạng PNG, JPEG hoặc WebP.' };
  }

  for (const declared of declaredMimes) {
    if (declared !== detectedMime) {
      return {
        ok: false,
        error: 'Định dạng tệp ảnh không khớp với nội dung thực tế. Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP.',
      };
    }
  }

  return {
    ok: true,
    dataUri: `data:${detectedMime};base64,${cleanBase64}`,
    mimeType: detectedMime,
    byteLength: decoded.bytes.byteLength,
  };
}
