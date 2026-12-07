/**
 * Injected with `scripting.executeScript` into the frame the user right-clicked, only after
 * that user gesture. Runs with the page's cookies, referrer and blob scope, which lets
 * Pixlance read `blob:` images and images that refuse requests without the page context.
 *
 * MUST be self-contained: executeScript serializes the function source, so it cannot use
 * imports or outer variables. It only reads; it never modifies the page.
 *
 * Base64 encoding uses FileReader rather than typed-array manipulation: in Firefox content
 * scripts, buffers returned by page APIs are wrapped (Xray) and methods such as `subarray`
 * throw "Permission denied to access property constructor".
 */
export interface PageFetchSuccess {
  ok: true;
  base64: string;
  contentType: string | null;
  contentDisposition: string | null;
  finalUrl: string;
}

export interface PageFetchFailure {
  ok: false;
  status: number;
  reason: 'http' | 'network' | 'too_large' | 'read';
}

export type PageFetchResult = PageFetchSuccess | PageFetchFailure;

export async function pageFetchImage(url: string, maxBytes: number): Promise<PageFetchResult> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'include', cache: 'force-cache' });
  } catch {
    return { ok: false, status: 0, reason: 'network' };
  }
  if (!response.ok) return { ok: false, status: response.status, reason: 'http' };
  let blob: Blob;
  try {
    blob = await response.blob();
  } catch {
    return { ok: false, status: response.status, reason: 'read' };
  }
  if (blob.size > maxBytes) return { ok: false, status: response.status, reason: 'too_large' };
  const dataUrl = await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl?.indexOf(',') ?? -1;
  if (!dataUrl || comma < 0) return { ok: false, status: response.status, reason: 'read' };
  return {
    ok: true,
    base64: dataUrl.slice(comma + 1),
    contentType: response.headers.get('content-type'),
    contentDisposition: response.headers.get('content-disposition'),
    finalUrl: response.url || url,
  };
}
