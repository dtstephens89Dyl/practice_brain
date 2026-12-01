import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithServices } from "../test/services";
import { Library } from "./Library";

// Score parsing is alphaTab's job; here each file's first byte picks a fixture.
vi.mock("../notation/readScore", () => ({
  readScoreInfo: vi.fn(async (data: Uint8Array) => {
    if (data[0] === 1) return { title: "Test etude", tempo: 96 };
    if (data[0] === 2) return { tempo: 500 };
    throw new Error("not a score");
  }),
}));

const file = (name: string, first: number) =>
  new File([new Uint8Array([first, 0, 0])], name);

async function importFiles(files: File[]) {
  const user = userEvent.setup({ applyAccept: false });
  const rendered = renderWithServices(<Library />);
  await user.upload(await screen.findByLabelText("Import scores"), files);
  await screen.findByRole("status");
  return rendered;
}

describe("Import scores (NOT-5)", () => {
  it("imports each valid file as a learning song", async () => {
    const { services } = await importFiles([
      file("etude.gp", 1),
      file("riff.musicxml", 2),
    ]);
    const items = await services.repositories.items.list();
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(item).toMatchObject({ type: "song", status: "learning" });
      expect(item.score).toMatchObject({ kind: "file", track: 0 });
      if (item.score?.kind !== "file") throw new Error("no file");
      expect(
        await services.repositories.scoreFiles.get(item.score.fileId),
      ).toMatchObject({
        itemId: item.id,
        fileName: item.score.fileName,
      });
    }
    expect(items.find((i) => i.name === "Test etude")?.tempo).toBe(96);
    expect(screen.getByRole("status")).toHaveTextContent("Imported 2 songs.");
  });

  it("names the item from the score title, else the file name", async () => {
    await importFiles([file("etude.gp", 1), file("My riff.v2.gp5", 2)]);
    const list = await screen.findByRole("list", { name: "Library items" });
    expect(
      within(list).getByRole("button", { name: "Test etude" }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole("button", { name: "My riff.v2" }),
    ).toBeInTheDocument();
  });

  it("the import picker offers .mxl files and imports them", async () => {
    const user = userEvent.setup({ applyAccept: true });
    const { services } = renderWithServices(<Library />);
    await user.upload(await screen.findByLabelText("Import scores"), [
      file("etude.mxl", 1),
      file("riff.gp3", 2),
    ]);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Imported 2 songs.",
    );
    const items = await services.repositories.items.list();
    expect(
      items.map((i) => i.score?.kind === "file" && i.score.format).sort(),
    ).toEqual(["gp3", "mxl"]);
  });

  it("lists skipped files with the reason", async () => {
    const { services } = await importFiles([
      file("etude.gp", 1),
      file("notes.pdf", 1),
      file("broken.gpx", 9),
    ]);
    expect(await services.repositories.items.list()).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Imported 1 song. Skipped 2: notes.pdf (That file type isn't supported), broken.gpx (That file couldn't be read).",
    );
  });
});
