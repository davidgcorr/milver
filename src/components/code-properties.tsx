import { normalizeFunctions, structuralKinds } from "@/block-functions";
import { viewerLogic } from "@/viewer-code";
import {
  completeFunction,
  insertFunctionSnippet,
  buildBlockModule,
} from "@/block-code";
import { CodeEditor } from "./code-editor";
import { BlockHelp } from "./block-help";
import { useEffect, useRef, useState } from "react";
import { InspectorSection } from "./inspector-section";
import { Code2, Cable, FileUp } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Field } from "./editor-ui";
import { defaultModule, type BlockData, type BlockNode } from "@/model";
import { parseCodeFields, validVariable } from "@/code-config";

export function CodeProperties({
  node,
  update,
}: {
  node: BlockNode;
  update: (patch: Partial<BlockData>) => void;
}) {
  const disabled =
    (structuralKinds.includes(node.data.kind) && node.data.kind !== "python") ||
    (!!node.data.operation && node.data.operation.type !== "code");
  const computation = !!node.data.operation;
  const python = node.data.kind === "python";
  const raw =
    node.data.module ??
    (node.data.kind === "renderer" ? viewerLogic : python ? "" : defaultModule);
  const source =
    !computation &&
    !/(?:async\s+)?function\s+run\s*\(/.test(raw) &&
    (node.data.render !== undefined || node.data.kind === "renderer")
      ? completeFunction(raw, "run")
      : raw;
  const [draft, setDraft] = useState(node.data.codeDraft ?? source);
  const [mappings, setMappings] = useState<Record<string, string>>(() =>
    Object.fromEntries(node.data.ports.map((p) => [p.id, p.variable ?? ""])),
  );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const file = useRef<HTMLInputElement>(null),
    binaryFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setDraft(node.data.codeDraft ?? source);
    setError("");
    setNotice("");
  }, [node.id, source, node.data.codeDraft]);
  const changeDraft = (value: string) => {
    setDraft(value);
    update({ codeDraft: value === source ? undefined : value });
  };
  const portKey = JSON.stringify(
    node.data.ports.map((p) => [p.id, p.variable]),
  );
  useEffect(
    () =>
      setMappings(
        Object.fromEntries(
          node.data.ports.map((p) => [p.id, p.variable ?? ""]),
        ),
      ),
    [node.id, portKey],
  );
  const commit = (patch: Partial<BlockData>) => {
    try {
      const data = normalizeFunctions({ ...node.data, ...patch });
      parseCodeFields(data, data.ports);
      if (!computation && data.render !== undefined)
        buildBlockModule(data.module ?? "", data.render);
      update({
        ...patch,
        module: data.module,
        render: data.render,
        renderEnabled: data.renderEnabled,
        state: data.state,
      });
      setError("");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };
  const readSource = async (file: File) => {
    if (file.size > 100000)
      throw new Error("Source files must be smaller than 100 KB.");
    return file.text();
  };
  const declaration = `// Editable fields, declared separately from the calculation.\ndefineParameter('gain', {\n  type: 'number',\n  label: 'Gain',\n  default: 2\n});\n\n`;
  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : String(e));
  return (
    <InspectorSection
      defaultOpen
      title={python ? "Python source" : "Code function"}
      icon={Code2}
    >
      <section
        className={`property-section code-properties ${disabled ? "function-disabled" : ""}`}
      >
        {disabled && (
          <p className="field-help">
            Routing and structure are managed by the project runtime.
          </p>
        )}
        {!python && !disabled && (
          <div className="parameter-code-help">
            <p className="field-help">
              Declare parameters and helper functions above <code>run()</code>.
              Read values with <code>parameters.name</code>. Return the result;
              the runtime publishes it and updates Render.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => changeDraft(declaration + draft)}
            >
              Insert parameter declaration
            </Button>
          </div>
        )}
        <Field
          label={
            python
              ? "Python source"
              : node.data.render !== undefined
                ? "Declarations & run()"
                : "JavaScript ES module"
          }
        >
          <CodeEditor
            disabled={disabled}
            label={python ? "Python source" : "JavaScript source"}
            language={python ? "text" : "javascript"}
            value={draft}
            onChange={changeDraft}
          />
        </Field>
        <BlockHelp
          node={node}
          insert={(snippet) =>
            changeDraft(
              node.data.render !== undefined
                ? insertFunctionSnippet(draft, snippet)
                : draft + "\n\n" + snippet,
            )
          }
        />
        <div className="code-editor-actions">
          <Button
            size="sm"
            disabled={disabled || draft === source}
            onClick={() => {
              if (draft.length > 100000) {
                setError("Code exceeds 100 KB.");
                return;
              }
              if (commit({ module: draft, codeDraft: undefined }))
                setNotice("Code applied.");
            }}
          >
            Apply code
          </Button>
          <Button
            disabled={disabled}
            variant="outline"
            size="sm"
            onClick={() => file.current?.click()}
          >
            <FileUp />
            Import code
          </Button>
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept={python ? ".py,.txt" : ".js,.mjs,.txt"}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f)
              try {
                changeDraft(await readSource(f));
                setNotice("Code loaded. Apply code to save and run.");
                setError("");
              } catch (e) {
                fail(e);
              }
          }}
        />
        <InspectorSection
          title="Port variables"
          icon={Cable}
          className="code-bindings"
        >
          <div className="code-bindings-body">
            {" "}
            {computation ? (
              <p className="field-help">
                Inputs are available by variable name and port ID. Return an
                object keyed by output variables, e.g.{" "}
                <code>return &#123; result: value &#125;</code>.
              </p>
            ) : (
              <p className="field-help">
                Input variables are available as <code>inputs.name</code> and{" "}
                <code>variables.name</code>. Publish to an output variable with{" "}
                <code>emit(value, 'name')</code>. Port IDs also work.
              </p>
            )}
            <div className="variable-mappings">
              {node.data.ports.map((p) => (
                <Field
                  key={p.id}
                  label={`${p.type === "input" ? "In" : "Out"} · ${p.name} (${p.id})`}
                >
                  <Input
                    aria-label={`Variable for ${p.id}`}
                    value={mappings[p.id] ?? ""}
                    placeholder={p.type === "input" ? "input1" : "output1"}
                    onChange={(e) =>
                      setMappings((current) => ({
                        ...current,
                        [p.id]: e.target.value,
                      }))
                    }
                  />
                </Field>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                try {
                  const ports = node.data.ports.map((p) => {
                    const { variable: _variable, ...rest } = p;
                    const variable = mappings[p.id]?.trim();
                    if (variable && !validVariable(variable))
                      throw new Error(`Invalid variable: ${variable}`);
                    return { ...rest, ...(variable ? { variable } : {}) };
                  });
                  if (commit({ ports })) setNotice("Port mappings applied.");
                } catch (e) {
                  fail(e);
                }
              }}
              onClickCapture={() => setError("")}
            >
              Apply mappings
            </Button>
          </div>
        </InspectorSection>
        {(node.data.recipe === "WebAssembly" || node.data.wasm) && (
          <>
            <h3>WebAssembly binary</h3>
            <p className="field-help">
              {node.data.wasm?.filename ?? "No binary imported"}. The default
              wrapper calls a numeric exported function with inputs in port
              order. Customize the wrapper for memory, WASI or host imports.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => binaryFile.current?.click()}
            >
              <FileUp />
              Import .wasm
            </Button>
            <input
              hidden
              ref={binaryFile}
              type="file"
              accept=".wasm"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  try {
                    if (f.size > 1000000)
                      throw new Error("Wasm files must be smaller than 1 MB.");
                    const bytes = new Uint8Array(await f.arrayBuffer());
                    const module = await WebAssembly.compile(bytes);
                    const exports = WebAssembly.Module.exports(module).filter(
                      (e) => e.kind === "function",
                    );
                    if (!exports.length)
                      throw new Error("The module needs an exported function.");
                    let raw = "";
                    for (const byte of bytes) raw += String.fromCharCode(byte);
                    commit({
                      wasm: {
                        filename: f.name,
                        base64: btoa(raw),
                        exportName: exports[0].name,
                      },
                    });
                  } catch (e) {
                    fail(e);
                  }
              }}
            />
            <Field label="Exported function">
              <Input
                key={node.data.wasm?.filename}
                aria-label="Wasm exported function"
                defaultValue={node.data.wasm?.exportName ?? ""}
                onBlur={(e) => {
                  if (node.data.wasm)
                    commit({
                      wasm: { ...node.data.wasm, exportName: e.target.value },
                    });
                }}
              />
            </Field>
          </>
        )}
        {error && (
          <p className="code-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="field-help" role="status">
            {notice}
          </p>
        )}
      </section>
    </InspectorSection>
  );
}
