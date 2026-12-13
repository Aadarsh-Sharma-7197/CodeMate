export function hydrateMonacoModel(model, text, lfSequence) {
  // Set the whole value before binding so Monaco detects LF or CRLF from the
  // document instead of applying the platform default to incremental inserts.
  model.setValue(text);
  if (!text.includes("\n")) model.setEOL(lfSequence);
}
