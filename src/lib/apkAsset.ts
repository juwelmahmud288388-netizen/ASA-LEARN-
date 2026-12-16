const BUNDLED_SRC_APKS = import.meta.glob('/src/**/*.apk', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export interface BundledApkAsset {
  sourcePath: string;
  resolvedUrl: string;
  fileName: string;
}

export interface ResolvedApkDownload {
  url: string;
  fileName: string;
  isExternal: boolean;
  source: 'configured' | 'src_bundled';
}

export function getBundledSrcApk(): BundledApkAsset | null {
  const entries = Object.entries(BUNDLED_SRC_APKS).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0
  );
  if (entries.length === 0) return null;
  const [sourcePath, resolvedUrl] = entries[0]!;
  const rawName = sourcePath.split('/').pop() || 'asa-learn.apk';
  return {
    sourcePath,
    resolvedUrl,
    fileName: rawName.toLowerCase().endsWith('.apk') ? rawName : 'asa-learn.apk',
  };
}

function normalizeDriveShareUrl(parsed: URL): string {
  // Convert Google Drive viewer links into direct download links for Android browsers
  if (parsed.hostname === 'drive.google.com') {
    const fileMatch = parsed.pathname.match(/^\/file\/d\/([^/]+)/);
    if (fileMatch && fileMatch[1]) {
      return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileMatch[1])}`;
    }
  }
  return parsed.toString();
}

export function validateApkUrlInput(raw?: string): {
  valid: boolean;
  normalized: string | null;
  isSrcMatch: boolean;
  reason?: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: true, normalized: null, isSrcMatch: false };
  }

  const lower = trimmed.toLowerCase();
  if (/^(javascript|data|vbscript|file|blob):/i.test(lower)) {
    return {
      valid: false,
      normalized: null,
      isSrcMatch: false,
      reason: 'Unsupported URL scheme. Use https://, /downloads/..., or a src/ .apk path.',
    };
  }

  // Check if the path points to a bundled .apk inside src/
  const cleanedSlash = trimmed.replace(/^\.\//, '');
  const srcKey = cleanedSlash.startsWith('/src/')
    ? cleanedSlash
    : cleanedSlash.startsWith('src/')
      ? `/${cleanedSlash}`
      : null;

  if (srcKey && BUNDLED_SRC_APKS[srcKey]) {
    return { valid: true, normalized: BUNDLED_SRC_APKS[srcKey]!, isSrcMatch: true };
  }

  // Same-origin relative paths (e.g. /downloads/asa-learn.apk or downloads/asa-learn.apk)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    if (/\s/.test(trimmed)) {
      return { valid: false, normalized: null, isSrcMatch: false, reason: 'Path must not contain spaces.' };
    }
    return { valid: true, normalized: trimmed, isSrcMatch: false };
  }

  if (/^(downloads|assets)\//i.test(cleanedSlash)) {
    if (/\s/.test(cleanedSlash)) {
      return { valid: false, normalized: null, isSrcMatch: false, reason: 'Path must not contain spaces.' };
    }
    return { valid: true, normalized: `/${cleanedSlash}`, isSrcMatch: false };
  }

  if (/^src\//i.test(cleanedSlash)) {
    return {
      valid: false,
      normalized: null,
      isSrcMatch: false,
      reason: `No bundled .apk found at ${srcKey}. Place the .apk file inside src/ first or use /downloads/asa-learn.apk.`,
    };
  }

  // Domain without scheme -> prepend https://
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : '';

  if (!candidate) {
    return {
      valid: false,
      normalized: null,
      isSrcMatch: false,
      reason: 'Enter a valid https:// URL or /downloads/asa-learn.apk path.',
    };
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalized: null,
        isSrcMatch: false,
        reason: 'Only http:// and https:// URLs are allowed.',
      };
    }
    return { valid: true, normalized: normalizeDriveShareUrl(parsed), isSrcMatch: false };
  } catch {
    return {
      valid: false,
      normalized: null,
      isSrcMatch: false,
      reason: 'Invalid URL format.',
    };
  }
}

function inferApkFileName(url: string, version?: string): string {
  try {
    const pathname = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0] || '';
    const base = pathname.split('/').pop() || '';
    if (base && /\.apk$/i.test(base)) {
      return base;
    }
  } catch {
    // fallback below
  }
  const cleanVer = (version || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  return cleanVer ? `asa-learn-${cleanVer}.apk` : 'asa-learn.apk';
}

export function resolveSafeApkDownload(
  configuredUrl?: string,
  version?: string
): ResolvedApkDownload | null {
  const checked = validateApkUrlInput(configuredUrl);
  if (checked.valid && checked.normalized) {
    const isExternal = /^https?:\/\//i.test(checked.normalized);
    return {
      url: checked.normalized,
      fileName: inferApkFileName(checked.normalized, version),
      isExternal,
      source: checked.isSrcMatch ? 'src_bundled' : 'configured',
    };
  }

  // Automatic fallback if an .apk asset is placed in src/ (when no custom URL is set)
  if (!(configuredUrl || '').trim()) {
    const bundled = getBundledSrcApk();
    if (bundled) {
      return {
        url: bundled.resolvedUrl,
        fileName: bundled.fileName,
        isExternal: false,
        source: 'src_bundled',
      };
    }
  }

  return null;
}
