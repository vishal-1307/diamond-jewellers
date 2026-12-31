/** Keep JSON data from ending its containing HTML script element. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, String.fromCharCode(92) + 'u003c');
}
