import type { BlockData } from "./model";
import type { PropertyField, PropertyValue } from "./inspector-properties";

/** Self-contained so the same registration API can be embedded in isolated exports. */
export function createParameterRuntime(
  getBlock: () => Partial<BlockData>,
  publish?: (path: string, value: PropertyField) => void,
) {
  const definitions = new Map<string, PropertyField>();
  function validJson(value: unknown): boolean {
    let budget = 12000;
    const seen = new Set<object>();
    function visit(item: unknown, depth: number): boolean {
      if (--budget < 0 || depth > 12) return false;
      if (
        item === null ||
        typeof item === "boolean" ||
        typeof item === "string"
      )
        return typeof item !== "string" || item.length <= 10000;
      if (typeof item === "number") return !Number.isNaN(item);
      if (typeof item !== "object" || seen.has(item)) return false;
      seen.add(item);
      const valid = Array.isArray(item)
        ? item.every((value) => visit(value, depth + 1))
        : Object.getPrototypeOf(item) === Object.prototype &&
          Object.entries(item).every(
            ([key, value]) =>
              !["__proto__", "constructor", "prototype"].includes(key) &&
              visit(value, depth + 1),
          );
      seen.delete(item);
      return valid;
    }
    return visit(value, 0);
  }
  function validValue(
    field: PropertyField,
    value: unknown,
  ): value is PropertyValue {
    if (field.type === "json") return validJson(value);
    if (field.type === "number")
      return (
        typeof value === "number" &&
        Number.isFinite(value) &&
        (field.min === undefined || value >= field.min) &&
        (field.max === undefined || value <= field.max)
      );
    if (field.type === "boolean") return typeof value === "boolean";
    return (
      typeof value === "string" &&
      value.length <= 10000 &&
      (field.type !== "color" || /^#[0-9a-f]{6}$/i.test(value)) &&
      (field.type !== "select" || !!field.options?.includes(value))
    );
  }
  function defineParameter(name: string, options: PropertyField) {
    if (
      !/^[A-Za-z_$][\w$]{0,63}$/.test(name) ||
      ["__proto__", "prototype", "constructor"].includes(name)
    )
      throw new Error("Invalid parameter name.");
    if (
      !options ||
      typeof options !== "object" ||
      !["number", "text", "boolean", "color", "select", "json"].includes(
        options.type,
      )
    )
      throw new Error("Invalid parameter type.");
    if (
      options.label !== undefined &&
      (typeof options.label !== "string" || options.label.length > 120)
    )
      throw new Error("Invalid parameter label.");
    for (const bound of ["min", "max", "step"] as const)
      if (options[bound] !== undefined && !Number.isFinite(options[bound]))
        throw new Error("Invalid parameter bounds.");
    if (
      (options.step !== undefined && options.step <= 0) ||
      (options.min !== undefined &&
        options.max !== undefined &&
        options.min > options.max)
    )
      throw new Error("Invalid parameter range.");
    if (
      options.type === "select" &&
      (!Array.isArray(options.options) ||
        !options.options.length ||
        options.options.length > 100 ||
        options.options.some(
          (option) => typeof option !== "string" || option.length > 10000,
        ))
    )
      throw new Error("Invalid parameter options.");
    if (!validValue(options, options.default))
      throw new Error("Invalid parameter default.");
    const field: PropertyField = {
      type: options.type,
      default: options.default,
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.type === "number"
        ? Object.fromEntries(
            ["min", "max", "step"]
              .filter(
                (key) => options[key as keyof PropertyField] !== undefined,
              )
              .map((key) => [key, options[key as keyof PropertyField]]),
          )
        : {}),
      ...(options.type === "select" ? { options: [...options.options!] } : {}),
    };
    if (JSON.stringify(definitions.get(name)) !== JSON.stringify(field)) {
      definitions.set(name, field);
      publish?.("propertyFields." + name, field);
    }
    const block = getBlock();
    return Object.hasOwn(block.parameters ?? {}, name) &&
      validValue(field, block.parameters![name])
      ? block.parameters![name]
      : field.default;
  }
  const parameters = new Proxy(
    Object.create(null) as Record<string, PropertyValue>,
    {
      get: (_target, name: string) => {
        const block = getBlock();
        const field = definitions.get(name) ?? block.propertyFields?.[name];
        if (
          Object.hasOwn(block.parameters ?? {}, name) &&
          (!field || validValue(field, block.parameters![name]))
        )
          return block.parameters![name];
        return field?.default;
      },
      ownKeys: () => [
        ...new Set([
          ...definitions.keys(),
          ...Object.keys(getBlock().propertyFields ?? {}),
          ...Object.keys(getBlock().parameters ?? {}),
        ]),
      ],
      getOwnPropertyDescriptor: () => ({
        enumerable: true,
        configurable: true,
      }),
    },
  );
  function defineParameters(fields: Record<string, PropertyField>) {
    for (const [name, field] of Object.entries(fields))
      defineParameter(name, field);
    return parameters;
  }
  return { parameters, defineParameter, defineParameters };
}
