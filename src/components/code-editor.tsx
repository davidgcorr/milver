import { RenderBoundary } from "./render-boundary";
import { useState } from "react";
import CodeMirrorField from "./codemirror-field";
import { Maximize2 } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";

export function CodeEditor({
  value,
  onChange,
  label,
  language = "javascript",
  expandable = true,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  language?: "javascript" | "json" | "text";
  expandable?: boolean;
  disabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [formatError, setFormatError] = useState("");
  async function formatCode() {
    try {
      const [prettier, babel, estree] = await Promise.all([
        import("prettier/standalone"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
      ]);
      onChange(
        (
          await prettier.format(value, {
            parser: language === "json" ? "json" : "babel",
            plugins: [babel.default, estree.default],
            singleQuote: true,
            printWidth: 88,
            tabWidth: 2,
          })
        ).trim(),
      );
      setFormatError("");
    } catch (error) {
      setFormatError(error instanceof Error ? error.message : String(error));
    }
  }
  return (
    <div className={`source-editor ${disabled ? "function-disabled" : ""}`}>
      <div className="source-editor-bar">
        <span>
          {language === "javascript"
            ? "JavaScript / JSX"
            : language.toUpperCase()}
        </span>
        {language !== "text" && (
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Format ${label}`}
            disabled={disabled}
            onClick={() => void formatCode()}
          >
            Format
          </Button>
        )}
        {expandable && (
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`Expand ${label}`}
            disabled={disabled}
            onClick={() => setExpanded(true)}
          >
            <Maximize2 />
          </Button>
        )}
      </div>
      <RenderBoundary resetKey={`${label}:${language}`}>
        <CodeMirrorField
          value={value}
          onChange={onChange}
          label={label}
          language={language}
          disabled={disabled}
        />
      </RenderBoundary>
      {formatError && (
        <p className="code-error" role="alert">
          {formatError}
        </p>
      )}
      {expandable && (
        <Dialog open={expanded} onOpenChange={setExpanded}>
          <DialogContent className="expanded-code-dialog">
            <DialogHeader>
              <DialogTitle>{label}</DialogTitle>
            </DialogHeader>
            <CodeEditor
              value={value}
              onChange={onChange}
              label={`Expanded ${label}`}
              language={language}
              expandable={false}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
