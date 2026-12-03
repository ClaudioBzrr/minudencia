export type NumberedLine = { lineNumber: number };

export type CitationIntegrityCode = "missing" | "duplicate";

export class CitationIntegrityError extends Error {
  constructor(
    readonly code: CitationIntegrityCode,
    readonly lineNumber: number,
  ) {
    super(
      code === "missing"
        ? `Statement line ${lineNumber} is missing`
        : `Statement line ${lineNumber} is duplicated`,
    );
    this.name = "CitationIntegrityError";
  }
}

/**
 * Resolves a statement line by number and refuses ambiguous data.
 * The statement UI and the assistant both rely on lineNumber as the citation
 * key; a missing or duplicated number must fail loudly instead of highlighting
 * the wrong row.
 */
export function resolveNumberedLine<T extends NumberedLine>(lines: readonly T[], lineNumber: number): T {
  let match: T | undefined;
  for (const line of lines) {
    if (line.lineNumber !== lineNumber) continue;
    if (match) throw new CitationIntegrityError("duplicate", lineNumber);
    match = line;
  }
  if (!match) throw new CitationIntegrityError("missing", lineNumber);
  return match;
}
