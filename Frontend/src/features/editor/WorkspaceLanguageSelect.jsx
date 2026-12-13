import { useMutation, useQueryClient } from "@tanstack/react-query";
import { workspaceIdeApi } from "../files/workspaceIdeApi.js";
import { toast } from "../../stores/toastStore.js";

const LANGUAGES = [
  ["python", "Python"],
  ["javascript", "JavaScript"],
  ["java", "Java"],
  ["c", "C"],
  ["cpp", "C++"],
];

export const EXECUTABLE_LANGUAGES = new Set(LANGUAGES.map(([language]) => language));

export function WorkspaceLanguageSelect({ workspaceId, files, activeFile, canEdit, onOpen }) {
  const queryClient = useQueryClient();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: async (language) => {
      const { data: { file } } = await workspaceIdeApi.openLanguageFile(workspaceId, language);
      const queryKey = ["workspace", workspaceId, "files"];
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, (current = []) =>
        current.some(({ id }) => id === file.id)
          ? current.map((item) => item.id === file.id ? file : item)
          : [...current, file]
      );
      void queryClient.invalidateQueries({ queryKey, exact: true });
      return file;
    },
  });
  const available = new Set(files.map(({ starterLanguage }) => starterLanguage));

  return (
    <select
      aria-label="Workspace language"
      className="h-8 border-2 border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-semibold disabled:opacity-60"
      value={isPending ? variables : activeFile?.starterLanguage || ""}
      disabled={isPending || (!canEdit && !LANGUAGES.some(([language]) => available.has(language)))}
      onChange={(event) => mutate(event.target.value, {
        onSuccess: (file) => onOpen(file.id),
        onError: (error) => toast({
          title: "Couldn't open language file",
          description: error.message,
          variant: "error",
        }),
      })}
    >
      <option value="" disabled>Language</option>
      {LANGUAGES.map(([language, label]) => (
        <option key={language} value={language} disabled={!canEdit && !available.has(language)}>
          {label}
        </option>
      ))}
    </select>
  );
}
