import { describe, expect, it } from "vitest";
import {
  CHART_IMPORT_ACCEPT,
  importedChartSong,
  isChartFile,
} from "../src/index";

// Written for these tests; not from any published song.
describe("chart files (CHD-6)", () => {
  it("knows chart files by extension", () => {
    expect(
      ["a.cho", "b.CHOPRO", "c.chordpro", "d.txt"].map(isChartFile),
    ).toEqual([true, true, true, true]);
    expect(isChartFile("e.gp")).toBe(false);
    expect(isChartFile("chords")).toBe(false);
    expect(CHART_IMPORT_ACCEPT).toBe(".cho,.chopro,.chordpro,.txt");
  });

  it("a chordpro file becomes a learning song with its chart, key and tempo", () => {
    const source =
      "{title: Harbour}\n{key: G}\n{capo: 2}\n{tempo: 96}\n[G]Morning [D]light";
    const result = importedChartSong(source, "harbour.cho");
    expect(result).toEqual({
      item: {
        name: "Harbour",
        type: "song",
        status: "learning",
        // Shapes in G with a capo on 2 sound in A.
        keys: ["A"],
        currentKey: "A",
        tonality: "major",
        tags: [],
        tempo: 96,
        chart: { source },
      },
    });
  });

  it("a minor key sets the tonality; no title uses the file name", () => {
    const result = importedChartSong(
      "{key: Em}\n[Em]Low [C]tide",
      "low tide.chopro",
    );
    expect(result).toMatchObject({
      item: { name: "low tide", keys: ["E"], tonality: "minor" },
    });
    if (!("item" in result)) throw new Error("no item");
    expect(result.item.tempo).toBeUndefined();
  });

  it("a txt file is read as chords over words", () => {
    const result = importedChartSong(
      "G       C\nMorning light\n",
      "morning.txt",
    );
    expect(result).toMatchObject({
      item: {
        name: "morning",
        keys: [],
        chart: { source: "[G]Morning [C]light" },
      },
    });
  });

  it("an empty file is skipped", () => {
    expect(importedChartSong("  \n", "empty.cho")).toEqual({
      error: "That file has no chart in it",
    });
  });
});
