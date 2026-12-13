import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { BrutalistButton } from "../../components/ui/Brutalist.jsx";

const LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "go", label: "Go" },
];

export function CreateWorkspaceModal({ isOpen, onClose, onCreate, isPending }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [defaultLanguage, setDefaultLanguage] = useState("javascript");
  const [mode, setMode] = useState("STANDARD");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate({
      name: name.trim(),
      description: description.trim(),
      defaultLanguage,
      mode,
    });
    setName("");
    setDescription("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-ws-title"
    >
      <div className="brutalist-card w-full max-w-md bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 id="create-ws-title" className="font-display text-lg">
            NEW WORKSPACE
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded hover:bg-[var(--background)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label htmlFor="ws-name" className="block text-xs font-bold mb-1">
              Workspace name
            </label>
            <input
              id="ws-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. backend-interview-prep"
              className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ws-desc" className="block text-xs font-bold mb-1">
              Description (optional)
            </label>
            <input
              id="ws-desc"
              type="text"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of this session"
              className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:bg-[var(--surface)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ws-lang" className="block text-xs font-bold mb-1">
                Default language
              </label>
              <select
                id="ws-lang"
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value)}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ws-mode" className="block text-xs font-bold mb-1">
                Template mode
              </label>
              <select
                id="ws-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-lg border-2 border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:outline-none"
              >
                <option value="STANDARD">Standard IDE</option>
                <option value="INTERVIEW">Interview &amp; Mentoring</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-2">
            <BrutalistButton type="button" variant="surface" onClick={onClose}>
              Cancel
            </BrutalistButton>
            <BrutalistButton type="submit" variant="primary" disabled={isPending || !name.trim()}>
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create</span>
            </BrutalistButton>
          </div>
        </form>
      </div>
    </div>
  );
}
