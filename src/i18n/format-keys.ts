/**
 * Client-safe translation helpers. No filesystem, no server-only imports: a
 * client component receives a flattened message map from its server parent and
 * looks strings up here.
 */

export type FlatMessages = Record<string, string>;

export function flatten(dictionary: unknown, prefix = "", out: FlatMessages = {}): FlatMessages {
  if (typeof dictionary === "string") {
    out[prefix] = dictionary;
    return out;
  }
  if (dictionary && typeof dictionary === "object") {
    for (const [key, value] of Object.entries(dictionary as Record<string, unknown>)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

export function tf(messages: FlatMessages, key: string, vars?: Record<string, string | number>): string {
  const template = messages[key];
  if (template === undefined) return key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}
