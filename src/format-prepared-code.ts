import prepared from "./prepared-code.json";

type PreparedCode = Record<
  string,
  {
    source: { hash: string; code: string };
    render: { hash: string; code: string };
  }
>;
export function codeHash(source: string) {
  let hash = 2166136261;
  for (let index = 0; index < source.length; index++)
    hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16);
}
export function preparedCode(
  name: string,
  kind: "source" | "render",
  source: string,
) {
  const saved = (prepared as PreparedCode)[name]?.[kind];
  return saved?.hash === codeHash(source) ? saved.code : source;
}
