import { CitationIntegrityError, resolveNumberedLine } from "@/domain/attribution/citation-integrity";

const line = (lineNumber: number) => ({ lineNumber });

describe("citation integrity", () => {
  it("rejects a citation that points to a missing line", () => {
    expect(() => resolveNumberedLine([line(1), line(3)], 2)).toThrow(CitationIntegrityError);

    try {
      resolveNumberedLine([line(1), line(3)], 2);
    } catch (error) {
      expect(error).toBeInstanceOf(CitationIntegrityError);
      expect((error as CitationIntegrityError).code).toBe("missing");
      expect((error as CitationIntegrityError).lineNumber).toBe(2);
    }
  });

  it("rejects a citation that points to a duplicated line", () => {
    expect(() => resolveNumberedLine([line(1), line(1), line(3)], 1)).toThrow(CitationIntegrityError);

    try {
      resolveNumberedLine([line(1), line(1), line(3)], 1);
    } catch (error) {
      expect(error).toBeInstanceOf(CitationIntegrityError);
      expect((error as CitationIntegrityError).code).toBe("duplicate");
      expect((error as CitationIntegrityError).lineNumber).toBe(1);
    }
  });
});
