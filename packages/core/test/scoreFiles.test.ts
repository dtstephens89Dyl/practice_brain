import { describe, expect, it } from "vitest";
import {
  SCORE_FILE_ACCEPT,
  SCORE_FILE_MAX_BYTES,
  SCORE_IMPORT_ACCEPT,
  scoreFormat,
  validateImportFile,
  validateScoreFile,
} from "../src/scoreFiles";

describe("score files", () => {
  it("rejects unsupported file types and files over 10 MB", () => {
    expect(validateScoreFile({ name: "lick.png", size: 100 })).toEqual({
      error: "That file type isn't supported",
    });
    expect(validateScoreFile({ name: "no-extension", size: 100 })).toEqual({
      error: "That file type isn't supported",
    });
    expect(
      validateScoreFile({ name: "big.gp", size: SCORE_FILE_MAX_BYTES + 1 }),
    ).toEqual({
      error: "That file is over 10 MB",
    });
    expect(
      validateScoreFile({ name: "exactly.gp5", size: SCORE_FILE_MAX_BYTES }),
    ).toEqual({
      format: "gp5",
    });
  });

  it("reads the format from the extension, ignoring case", () => {
    expect(scoreFormat("Song.GPX")).toBe("gpx");
    expect(scoreFormat("a.gp")).toBe("gp");
    expect(scoreFormat("b.musicxml")).toBe("musicxml");
    expect(scoreFormat("c.xml")).toBe("musicxml");
    expect(scoreFormat("d.mid")).toBeUndefined();
  });

  it("accepts compressed MusicXML and every Guitar Pro version alphaTab reads", () => {
    expect(scoreFormat("Etude.MXL")).toBe("mxl");
    expect(scoreFormat("old.gp3")).toBe("gp3");
    expect(scoreFormat("old.gp4")).toBe("gp4");
    expect(validateScoreFile({ name: "etude.mxl", size: 100 })).toEqual({
      format: "mxl",
    });
    const accept = SCORE_FILE_ACCEPT.split(",");
    for (const ext of [
      ".gp",
      ".gpx",
      ".gp3",
      ".gp4",
      ".gp5",
      ".musicxml",
      ".xml",
      ".mxl",
    ]) {
      expect(accept).toContain(ext);
    }
    expect(accept).toContain("application/vnd.recordare.musicxml");
  });
});

describe("score import (NOT-5)", () => {
  it("builds a learning song named from the title, else the file name", async () => {
    const { importedSong, importSummary } = await import("../src/index");
    expect(importedSong({ title: " Etude ", tempo: 96.4 }, "x.gp")).toEqual({
      name: "Etude",
      type: "song",
      status: "learning",
      keys: [],
      tags: [],
      tempo: 96,
    });
    expect(importedSong({ tempo: 900 }, "riff.musicxml")).not.toHaveProperty(
      "tempo",
    );
    expect(importedSong({}, "riff.musicxml").name).toBe("riff");
    expect(
      importSummary(4, [
        { fileName: "notes.pdf", reason: "That file type isn't supported" },
      ]),
    ).toBe(
      "Imported 4 songs. Skipped 1: notes.pdf (That file type isn't supported).",
    );
  });

  it("accepts a pdf up to 10 MB and refuses larger files", () => {
    expect(validateScoreFile({ name: "Etude.PDF", size: 100 })).toEqual({
      format: "pdf",
    });
    expect(
      validateScoreFile({ name: "etude.pdf", size: SCORE_FILE_MAX_BYTES }),
    ).toEqual({ format: "pdf" });
    expect(
      validateScoreFile({ name: "etude.pdf", size: SCORE_FILE_MAX_BYTES + 1 }),
    ).toEqual({ error: "That file is over 10 MB" });
    expect(validateScoreFile({ name: "etude.docx", size: 100 })).toEqual({
      error: "That file type isn't supported",
    });
    const accept = SCORE_FILE_ACCEPT.split(",");
    expect(accept).toContain(".pdf");
    expect(accept).toContain("application/pdf");
    // alphaTab can't read a PDF: its format is not a ScoreFormat.
    expect(scoreFormat("etude.pdf")).toBeUndefined();
  });

  it("import scores still skips pdfs", () => {
    expect(validateImportFile({ name: "notes.pdf", size: 100 })).toEqual({
      error: "That file type isn't supported",
    });
    expect(validateImportFile({ name: "song.gp", size: 100 })).toEqual({
      format: "gp",
    });
    expect(SCORE_IMPORT_ACCEPT.split(",")).not.toContain(".pdf");
  });
});
