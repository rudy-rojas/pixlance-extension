// Builds a browser-specific manifest from the shared base and a per-target overlay.
// Kept separate from the build script so it can be unit-tested.

export const TARGETS = /** @type {const} */ (['chromium', 'firefox']);

/** Keys that must never appear in a given target's manifest (spec §4.2). */
export const FORBIDDEN_KEYS = {
  chromium: ['browser_specific_settings', 'background.scripts', 'background.page'],
  firefox: ['background.service_worker', 'minimum_chrome_version', 'permissions:offscreen'],
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Deep merge where arrays are concatenated without duplicates. */
export function mergeManifest(base, overlay) {
  const result = structuredClone(base);
  for (const [key, value] of Object.entries(overlay)) {
    const current = result[key];
    if (Array.isArray(current) && Array.isArray(value)) {
      result[key] = [...new Set([...current, ...value])];
    } else if (isPlainObject(current) && isPlainObject(value)) {
      result[key] = mergeManifest(current, value);
    } else {
      result[key] = structuredClone(value);
    }
  }
  return result;
}

/** Returns the list of forbidden keys present in a manifest for a target. */
export function findForbiddenKeys(manifest, target) {
  return FORBIDDEN_KEYS[target].filter((path) => {
    if (path.startsWith('permissions:')) {
      return (manifest.permissions ?? []).includes(path.slice('permissions:'.length));
    }
    let node = manifest;
    for (const part of path.split('.')) {
      if (!isPlainObject(node) || !(part in node)) return false;
      node = node[part];
    }
    return true;
  });
}

export function buildManifest({ base, overlay, version, target }) {
  const manifest = mergeManifest(base, overlay);
  manifest.version = version;
  const forbidden = findForbiddenKeys(manifest, target);
  if (forbidden.length > 0) {
    throw new Error(`Manifest for ${target} contains unsupported keys: ${forbidden.join(', ')}`);
  }
  return manifest;
}
