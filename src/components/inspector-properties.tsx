import { useState } from "react";
import type { BlockData } from "@/model";
import {
  defineInspectorProperty,
  validPropertyName,
  validPropertyValue,
  type PropertyField,
  type PropertyValue,
} from "@/inspector-properties";
import { parseSignal, stringifySignal } from "@/signal-json";
import { Field } from "./editor-ui";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { ColorSelector } from "./color-selector";
import { Plus, Pencil, Trash2, X } from "lucide-react";

function JsonParameter({
  label,
  value,
  change,
}: {
  label: string;
  value: PropertyValue;
  change: (next: PropertyValue) => void;
}) {
  const [draft, setDraft] = useState(() => stringifySignal(value));
  const [error, setError] = useState("");
  return (
    <>
      <Textarea
        aria-label={label}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          try {
            change(parseSignal(draft));
            setError("");
          } catch {
            setError("Enter a valid JSON value.");
          }
        }}
      />
      {error && (
        <p className="code-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

export function InspectorProperties({
  data,
  update,
}: {
  data: BlockData;
  update: (patch: Partial<BlockData>) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [label, setLabel] = useState("");
  const [type, setType] = useState<PropertyField["type"]>("number");
  const [defaultValue, setDefaultValue] = useState("1");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [step, setStep] = useState("");
  const [options, setOptions] = useState("");
  const [error, setError] = useState("");
  const fields = Object.entries(data.propertyFields ?? {});

  function openEditor(key: string, field?: PropertyField) {
    setEditing(key);
    setName(key);
    setLabel(field?.label ?? key);
    setType(field?.type ?? "number");
    setDefaultValue(
      field
        ? field.type === "json"
          ? stringifySignal(field.default)
          : String(field.default)
        : "1",
    );
    setMin(field?.min === undefined ? "" : String(field.min));
    setMax(field?.max === undefined ? "" : String(field.max));
    setStep(field?.step === undefined ? "" : String(field.step));
    setOptions(field?.options?.join("\n") ?? "");
    setError("");
  }
  function save() {
    try {
      if (!validPropertyName(name))
        throw new Error("Use a valid variable name, such as learningRate.");
      if (editing === "" && Object.hasOwn(data.propertyFields ?? {}, name))
        throw new Error("This parameter already exists.");
      const field: PropertyField = {
        type,
        label: label || name,
        default:
          type === "number"
            ? defaultValue.trim() === ""
              ? NaN
              : Number(defaultValue)
            : type === "boolean"
              ? defaultValue === "true"
              : type === "json"
                ? parseSignal(defaultValue)
                : defaultValue,
        ...(type === "number"
          ? {
              ...(min !== "" ? { min: Number(min) } : {}),
              ...(max !== "" ? { max: Number(max) } : {}),
              ...(step !== "" ? { step: Number(step) } : {}),
            }
          : {}),
        ...(type === "select"
          ? { options: options.split("\n").filter(Boolean) }
          : {}),
      };
      update(defineInspectorProperty(data, name, field));
      setEditing(null);
      setError("");
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    }
  }
  function remove(name: string) {
    const propertyFields = { ...data.propertyFields },
      parameters = { ...data.parameters };
    delete propertyFields[name];
    delete parameters[name];
    update({ propertyFields, parameters });
  }

  return (
    <section className="property-section block-parameters">
      <div className="section-heading">
        <h3>Parameters</h3>
        <Button
          size="sm"
          variant="outline"
          aria-label="Add parameter"
          onClick={() => openEditor("")}
        >
          <Plus />
          Add
        </Button>
      </div>
      <p className="field-help">
        Read these fields as <code>parameters.name</code> in Code. Add as many
        fields as your block needs.
      </p>
      {!fields.length && (
        <p className="field-help">
          No parameters yet. Add a field here or declare one above run().
        </p>
      )}
      {fields.map(([name, field]) => {
        const label = field.label ?? name,
          value = Object.hasOwn(data.parameters ?? {}, name)
            ? data.parameters![name]
            : field.default;
        const change = (next: PropertyValue) => {
          if (validPropertyValue(field, next))
            update({ parameters: { ...data.parameters, [name]: next } });
        };
        return (
          <div className="parameter-field" key={name}>
            <div className="parameter-field-tools">
              <code>parameters.{name}</code>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Edit parameter ${name}`}
                onClick={() => openEditor(name, field)}
              >
                <Pencil />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove parameter ${name}`}
                onClick={() => remove(name)}
              >
                <Trash2 />
              </Button>
            </div>
            <Field label={label}>
              {field.type === "boolean" ? (
                <input
                  type="checkbox"
                  aria-label={label}
                  checked={value === true}
                  onChange={(event) => change(event.target.checked)}
                />
              ) : field.type === "select" ? (
                <select
                  aria-label={label}
                  value={String(value)}
                  onChange={(event) => change(event.target.value)}
                >
                  {field.options?.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              ) : field.type === "color" ? (
                <ColorSelector
                  label={label}
                  value={String(value)}
                  onChange={change}
                />
              ) : field.type === "json" ? (
                <JsonParameter
                  key={stringifySignal(value)}
                  label={label}
                  value={value}
                  change={change}
                />
              ) : (
                <Input
                  aria-label={label}
                  type={field.type === "number" ? "number" : "text"}
                  min={field.min}
                  max={field.max}
                  step={field.step ?? "any"}
                  value={String(value)}
                  onChange={(event) => {
                    if (field.type !== "number" || event.target.value !== "")
                      change(
                        field.type === "number"
                          ? Number(event.target.value)
                          : event.target.value,
                      );
                  }}
                />
              )}
            </Field>
          </div>
        );
      })}
      {editing !== null && (
        <div className="parameter-editor">
          <div className="section-heading">
            <h3>{editing === "" ? "Add parameter" : `Edit ${editing}`}</h3>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Cancel parameter editing"
              onClick={() => setEditing(null)}
            >
              <X />
            </Button>
          </div>
          <Field label="Variable name">
            <Input
              aria-label="Parameter name"
              value={name}
              disabled={editing !== ""}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field label="Label">
            <Input
              aria-label="Parameter label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </Field>
          <Field label="Type">
            <select
              aria-label="Parameter type"
              value={type}
              onChange={(event) => {
                const type = event.target.value as PropertyField["type"];
                setType(type);
                setDefaultValue(
                  type === "boolean"
                    ? "false"
                    : type === "json"
                      ? "[]"
                      : type === "color"
                        ? "#1971c2"
                        : type === "number"
                          ? "1"
                          : "",
                );
              }}
            >
              {["number", "text", "boolean", "color", "select", "json"].map(
                (type) => (
                  <option key={type}>{type}</option>
                ),
              )}
            </select>
          </Field>
          <Field label="Default value">
            {type === "boolean" ? (
              <select
                aria-label="Parameter default"
                value={defaultValue}
                onChange={(event) => setDefaultValue(event.target.value)}
              >
                <option>false</option>
                <option>true</option>
              </select>
            ) : (
              <Input
                aria-label="Parameter default"
                value={defaultValue}
                onChange={(event) => setDefaultValue(event.target.value)}
              />
            )}
          </Field>
          {type === "number" && (
            <div className="parameter-bounds">
              {[
                ["Minimum", min, setMin],
                ["Maximum", max, setMax],
                ["Step", step, setStep],
              ].map(([title, value, set]) => (
                <Field key={title as string} label={title as string}>
                  <Input
                    aria-label={`Parameter ${String(title).toLowerCase()}`}
                    type="number"
                    value={value as string}
                    onChange={(event) =>
                      (set as (v: string) => void)(event.target.value)
                    }
                  />
                </Field>
              ))}
            </div>
          )}
          {type === "select" && (
            <Field label="Options (one per line)">
              <Textarea
                aria-label="Parameter options"
                value={options}
                onChange={(event) => setOptions(event.target.value)}
              />
            </Field>
          )}
          {error && (
            <p role="alert" className="code-error">
              {error}
            </p>
          )}
          <Button size="sm" onClick={save}>
            Save parameter
          </Button>
        </div>
      )}
    </section>
  );
}
