import { expect, it } from "vitest";
import { createTextBuffer } from "monaco-editor/esm/vs/editor/common/model/textModel.js";
import * as Y from "yjs";
import { hydrateMonacoModel } from "./hydrateMonacoModel.js";

const starter = '#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!" << std::endl;\n    return 0;\n}\n';

function windowsModel() {
  let eol = "\r\n";
  let value = "";
  return {
    setValue(text) {
      const { textBuffer, disposable } = createTextBuffer(text, 2);
      eol = textBuffer.getEOL();
      value = text.replace(/\r?\n/g, eol);
      disposable.dispose();
    },
    setEOL() {
      eol = "\n";
      value = value.replace(/\r\n/g, eol);
    },
    append(text) {
      value += text.replace(/\r?\n/g, eol);
    },
    getValue: () => value,
  };
}

function editWorld(model, sharedText) {
  const offset = model.getValue().indexOf("World");
  // y-monaco uses Monaco's rangeOffset without converting between EOLs.
  sharedText.delete(offset, "World".length);
  sharedText.insert(offset, "Aadarsh");
}

it("reproduces shifted edits when a Windows model receives the LF starter incrementally", () => {
  const model = windowsModel();
  const doc = new Y.Doc();
  const sharedText = doc.getText("monaco");
  sharedText.insert(0, starter);
  model.append(starter);
  editWorld(model, sharedText);
  expect(sharedText.toString()).toContain('"Hello, WorAadarsh<< std::endl;');
  doc.destroy();
});

it.each(["\n", "\r\n"])("aligns shared edit offsets after hydrating a starter with EOL %j", (eol) => {
  const model = windowsModel();
  const doc = new Y.Doc();
  const sharedText = doc.getText("monaco");
  const source = starter.replaceAll("\n", eol);
  sharedText.insert(0, source);
  hydrateMonacoModel(model, sharedText.toString(), 0);
  expect(model.getValue()).toBe(source);
  editWorld(model, sharedText);
  expect(sharedText.toString()).toBe(source.replace("World", "Aadarsh"));
  doc.destroy();
});

it("initializes an empty Windows model with LF for later inserts", () => {
  const model = windowsModel();
  hydrateMonacoModel(model, "", 0);
  model.append(starter);
  expect(model.getValue()).toBe(starter);
});
