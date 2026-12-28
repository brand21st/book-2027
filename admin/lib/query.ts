export type Query = Record<string, string | undefined>;

/** An address with these parts, leaving out empty ones. */
export function address(path: string, query: Query) {
  const parts = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])));
  return parts.size ? `${path}?${parts}` : path;
}

export const isoDate = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "");
export type PageQuery = Promise<Record<string, string | string[] | undefined>>;
export const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
