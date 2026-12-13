export const LANGUAGE_CONFIG = {
  javascript: {
    id: "javascript",
    label: "JavaScript",
    extension: "js",
    executable: true,
    starterCode: `// Welcome to CodeMate\nfunction greet(name) {\n  return \`Hello, \${name}!\`;\n}\n\nconsole.log(greet("World"));\n`,
  },
  typescript: {
    id: "typescript",
    label: "TypeScript",
    extension: "ts",
    executable: false,
    starterCode: `type Greeting = string;\n\nfunction greet(name: string): Greeting {\n  return \`Hello, \${name}!\`;\n}\n\nconsole.log(greet("World"));\n`,
  },
  python: {
    id: "python",
    label: "Python",
    extension: "py",
    executable: true,
    starterCode: `# Welcome to CodeMate\ndef greet(name: str) -> str:\n    return f"Hello, {name}!"\n\nprint(greet("World"))\n`,
  },
  java: {
    id: "java",
    label: "Java",
    extension: "java",
    executable: true,
    starterCode: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n`,
  },
  c: {
    id: "c",
    label: "C",
    extension: "c",
    executable: true,
    starterCode: `#include <stdio.h>\n\nint main(void) {\n    printf("Hello, World!\\n");\n    return 0;\n}\n`,
  },
  cpp: {
    id: "cpp",
    label: "C++",
    extension: "cpp",
    executable: true,
    starterCode: `#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!" << std::endl;\n    return 0;\n}\n`,
  },
  go: {
    id: "go",
    label: "Go",
    extension: "go",
    executable: false,
    starterCode: `package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello, World!")\n}\n`,
  },
  html: {
    id: "html",
    label: "HTML",
    extension: "html",
    executable: false,
    starterCode: `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <title>CodeMate</title>\n  </head>\n  <body>\n    <h1>Hello, World!</h1>\n  </body>\n</html>\n`,
  },
  css: {
    id: "css",
    label: "CSS",
    extension: "css",
    executable: false,
    starterCode: `:root {\n  color-scheme: dark;\n}\n\nbody {\n  font-family: system-ui, sans-serif;\n}\n`,
  },
  json: {
    id: "json",
    label: "JSON",
    extension: "json",
    executable: false,
    starterCode: `{\n  "name": "codemate-workspace",\n  "version": "1.0.0"\n}\n`,
  },
  markdown: {
    id: "markdown",
    label: "Markdown",
    extension: "md",
    executable: false,
    starterCode: `# Workspace Notes\n\nStart collaborating here.\n`,
  },
  sql: {
    id: "sql",
    label: "SQL",
    extension: "sql",
    executable: false,
    starterCode: `SELECT 'Hello, CodeMate!' AS greeting;\n`,
  },
};

const EXT_TO_LANG = Object.values(LANGUAGE_CONFIG).reduce((acc, cfg) => {
  acc[cfg.extension] = cfg.id;
  return acc;
}, {});

export function detectLanguageFromFilename(filename) {
  const ext = filename.split(".").pop()?.toLowerCase();
  return EXT_TO_LANG[ext] || "plaintext";
}

export function getStarterFileForLanguage(language = "javascript") {
  const cfg = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.javascript;
  const name = cfg.id === "java" ? "Main.java" : `main.${cfg.extension}`;
  return {
    name,
    language: cfg.id,
    starterCode: cfg.starterCode,
  };
}

export const EXECUTABLE_LANGUAGES = Object.values(LANGUAGE_CONFIG)
  .filter(({ executable }) => executable)
  .map(({ id }) => id);
