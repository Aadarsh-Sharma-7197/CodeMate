import { useEffect, useRef, useState } from "react";
import { Editor } from "@monaco-editor/react";
import * as Y from "yjs";
import * as awarenessProtocol from "y-protocols/awareness";
import { MonacoBinding } from "y-monaco";
import { YjsSocketIOProvider } from "../collaboration/YjsSocketIOProvider.js";
import { hydrateMonacoModel } from "./hydrateMonacoModel.js";
import { getUserColor } from "../collaboration/cursorColors.js";
import { aiApi } from "../ai/aiApi.js";
import { useIdeStore } from "../../stores/ideStore.js";
import { toast } from "../../stores/toastStore.js";

function defineCodeMateThemes(monaco) {
  monaco.editor.defineTheme("codemate-light", {
    base: "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#FFFFFF",
      "editor.foreground": "#171717",
      "editorLineNumber.foreground": "#747474",
      "editorLineNumber.activeForeground": "#171717",
      "editor.lineHighlightBackground": "#F2F3F5",
      "editor.selectionBackground": "#F2D34F55",
      "editorGutter.background": "#FAFAFA",
    },
  });

  monaco.editor.defineTheme("codemate-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#0D1117",
      "editor.foreground": "#E6EDF3",
      "editorLineNumber.foreground": "#6E7681",
      "editorLineNumber.activeForeground": "#E6EDF3",
      "editor.lineHighlightBackground": "#161B22",
      "editor.selectionBackground": "#58A6FF33",
      "editorGutter.background": "#0D1117",
    },
  });
}

export function CollaborativeEditor({
  socket,
  workspaceId,
  file,
  user,
  canEdit,
  preferences,
  inlineAiEnabled,
  activeCodeRef,
  applyEditRef,
  onExplainSelection,
  onSelectionChange,
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const providerRef = useRef(null);
  const [editorReady, setEditorReady] = useState(false);
  const [readyFileId, setReadyFileId] = useState(null);

  const setSyncStatus = useIdeStore((s) => s.setSyncStatus);
  const setCursorPosition = useIdeStore((s) => s.setCursorPosition);

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    defineCodeMateThemes(monaco);
    monaco.editor.setTheme(preferences?.theme || "codemate-dark");
    setEditorReady(true);

    editor.onDidChangeCursorPosition((e) => {
      setCursorPosition({
        line: e.position.lineNumber,
        column: e.position.column,
      });
    });

    editor.onDidChangeCursorSelection(() => {
      const model = editor.getModel();
      const selection = editor.getSelection();
      if (model && selection && !selection.isEmpty()) {
        onSelectionChange?.(model.getValueInRange(selection));
      } else {
        onSelectionChange?.("");
      }
    });

    editor.addAction({
      id: "codemate-explain-selection",
      label: "Explain with AI Mate",
      contextMenuGroupId: "navigation",
      contextMenuOrder: 1,
      run: (ed) => {
        const model = ed.getModel();
        const sel = ed.getSelection();
        const selected = model && sel && !sel.isEmpty() ? model.getValueInRange(sel) : "";
        onExplainSelection?.(selected);
      },
    });
  };

  useEffect(() => {
    if (monacoRef.current && preferences?.theme) {
      monacoRef.current.editor.setTheme(preferences.theme);
    }
  }, [preferences?.theme]);

  // Optional debounced AI inline completions
  useEffect(() => {
    if (!editorReady || !monacoRef.current || !inlineAiEnabled || !canEdit || !file?.id) {
      return;
    }

    const monaco = monacoRef.current;
    let timer = null;
    let controller = null;

    const disposable = monaco.languages.registerInlineCompletionsProvider(
      file.language || "javascript",
      {
        provideInlineCompletions(model, position) {
          return new Promise((resolve) => {
            clearTimeout(timer);
            controller?.abort();
            timer = setTimeout(async () => {
              controller = new AbortController();
              try {
                const prefix = model.getValueInRange({
                  startLineNumber: Math.max(1, position.lineNumber - 25),
                  startColumn: 1,
                  endLineNumber: position.lineNumber,
                  endColumn: position.column,
                });
                const res = await aiApi.complete(
                  {
                    workspaceId,
                    fileId: file.id,
                    prefix,
                    suffix: "",
                    language: file.language || "javascript",
                  },
                  controller.signal
                );
                const text = res?.data?.completion;
                if (!text) return resolve({ items: [] });
                resolve({
                  items: [
                    {
                      insertText: text,
                      range: new monaco.Range(
                        position.lineNumber,
                        position.column,
                        position.lineNumber,
                        position.column
                      ),
                    },
                  ],
                });
              } catch {
                resolve({ items: [] });
              }
            }, 900);
          });
        },
        freeInlineCompletions() {},
      }
    );

    return () => {
      clearTimeout(timer);
      controller?.abort();
      disposable.dispose();
    };
  }, [editorReady, inlineAiEnabled, canEdit, workspaceId, file?.id, file?.language]);

  useEffect(() => {
    if (!editorReady || !editorRef.current || !monacoRef.current || !file?.id || !socket) {
      return;
    }

    const editor = editorRef.current;
    const monaco = monacoRef.current;

    const model = monaco.editor.createModel("", file.language || "plaintext");
    editor.setModel(model);
    editor.updateOptions({ readOnly: true });
    setReadyFileId(null);

    const ydoc = new Y.Doc();
    const yText = ydoc.getText("monaco");
    const awareness = new awarenessProtocol.Awareness(ydoc);

    const color = getUserColor(user?.id);
    awareness.setLocalStateField("user", {
      id: user?.id,
      name: user?.displayName || user?.username || "User",
      color,
    });

    const styleEl = document.createElement("style");
    document.head.appendChild(styleEl);

    const updateRemoteCursorStyles = () => {
      const rules = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === ydoc.clientID || !state?.user) return;
        const c = state.user.color || "#58A6FF";
        const label = (state.user.name || "User").replace(/"/g, '\\"');
        rules.push(`
          .yRemoteSelection-${clientId} { background-color: ${c}33; }
          .yRemoteSelectionHead-${clientId} { border-left: 2px solid ${c}; }
          .yRemoteSelectionHead-${clientId}::after { content: "${label}"; background-color: ${c}; color: #171717; }
        `);
      });
      styleEl.textContent = rules.join("\n");
    };

    awareness.on("change", updateRemoteCursorStyles);

    let binding;
    const provider = new YjsSocketIOProvider(socket, workspaceId, file.id, ydoc, awareness, {
      canEdit,
      onSyncChange: setSyncStatus,
      onInitialSync: () => {
        hydrateMonacoModel(model, yText.toString(), monaco.editor.EndOfLineSequence.LF);
        binding = new MonacoBinding(yText, model, new Set([editor]), awareness);
        if (activeCodeRef) {
          activeCodeRef.current = {
            workspaceId,
            fileId: file.id,
            read: () => editor.getModel() === model ? model.getValue() : null,
          };
        }
        setReadyFileId(file.id);
      },
      onReadOnlyRejected: (reason) => {
        toast({
          title: reason === "EDITING_LOCKED" ? "Editing is locked" : "Read-only access",
          description: "Your changes cannot be saved in read-only mode.",
          variant: "warning",
        });
      },
    });
    providerRef.current = provider;

    if (applyEditRef) {
      applyEditRef.current = (targetFileId, originalText, replacementText) => {
        if (targetFileId !== file.id || !binding) return false;
        const full = yText.toString();
        const idx = full.indexOf(originalText);
        if (idx === -1) return false;
        ydoc.transact(() => {
          yText.delete(idx, originalText.length);
          yText.insert(idx, replacementText);
        });
        return true;
      };
    }

    return () => {
      if (activeCodeRef) activeCodeRef.current = null;
      if (applyEditRef) applyEditRef.current = null;
      awareness.off("change", updateRemoteCursorStyles);
      styleEl.remove();
      binding?.destroy();
      provider.destroy();
      providerRef.current = null;
      ydoc.destroy();
      model.dispose();
    };
  }, [editorReady, workspaceId, file?.id, socket, user?.id, user?.displayName, user?.username]);

  useEffect(() => {
    if (editorRef.current && file?.language && monacoRef.current) {
      const model = editorRef.current.getModel();
      if (model) {
        monacoRef.current.editor.setModelLanguage(model, file.language);
      }
    }
  }, [file?.language]);

  useEffect(() => {
    if (providerRef.current) {
      providerRef.current.setCanEdit(canEdit);
    }
  }, [canEdit]);

  return (
    <div className="h-full w-full relative">
      <Editor
        height="100%"
        theme={preferences?.theme || "codemate-dark"}
        onMount={handleMount}
        options={{
          fontSize: preferences?.fontSize || 14,
          tabSize: preferences?.tabSize || 2,
          wordWrap: preferences?.wordWrap ? "on" : "off",
          minimap: { enabled: Boolean(preferences?.minimapEnabled) },
          readOnly: !canEdit || readyFileId !== file.id,
          automaticLayout: true,
          fontFamily: "var(--font-mono)",
          padding: { top: 12 },
          scrollBeyondLastLine: false,
          bracketPairColorization: { enabled: true },
          smoothScrolling: true,
          inlineSuggest: { enabled: Boolean(inlineAiEnabled) },
        }}
      />
    </div>
  );
}
