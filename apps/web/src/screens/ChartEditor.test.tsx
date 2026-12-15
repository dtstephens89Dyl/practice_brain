import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithServices, testServices } from "../test/services";
import { ItemEditor } from "./ItemEditor";
import { Library } from "./Library";

// Written for these tests; not from any published song.
const PASTED = [
  "[Verse 1]",
  "G         C",
  "Morning light on the harbour",
  "",
  "[Chorus]",
  "Am   D",
  "Sing it slow",
].join("\n");

function renderSong(source?: string) {
  const onSave = vi.fn();
  render(
    <ItemEditor
      title="Edit item"
      initial={{
        name: "Harbour song",
        type: "song",
        status: "learning",
        keys: ["G"],
        tonality: "major",
        tags: [],
        ...(source === undefined ? {} : { chart: { source } }),
      }}
      onSave={onSave}
      onCancel={() => {}}
    />,
  );
  return { onSave };
}

describe("Chord charts: paste a chart (CHD-1)", () => {
  it("pasting a chart shows a live preview", async () => {
    const user = userEvent.setup();
    const { onSave } = renderSong();
    await user.click(screen.getByRole("tab", { name: "Chart" }));
    await user.click(screen.getByLabelText("Chord chart"));
    await user.paste(PASTED);

    const box = screen.getByLabelText<HTMLTextAreaElement>("Chord chart");
    expect(box.value).toBe(
      [
        "{start_of_verse: Verse 1}",
        "[G]Morning li[C]ght on the harbour",
        "",
        "{end_of_verse}",
        "{start_of_chorus: Chorus}",
        "[Am]Sing [D]it slow",
        "{end_of_chorus}",
      ].join("\n"),
    );

    const preview = screen.getByRole("region", { name: "Chart preview" });
    expect(within(preview).getByText("Verse 1")).toBeInTheDocument();
    expect(within(preview).getByText("Chorus")).toBeInTheDocument();
    expect(within(preview).getByText("Am")).toBeInTheDocument();
    expect(within(preview).getByText("ght on the harbour")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ chart: { source: box.value } }),
      undefined,
    );
  });

  it("a parse error names its line", async () => {
    const user = userEvent.setup();
    renderSong("{title: Harbour}\n[G]Morning\n[Am light");
    await user.click(screen.getByRole("tab", { name: "Chart" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Line 3: A chord is missing its ].",
    );
    // The rest of the chart still draws.
    expect(screen.getByText("Harbour")).toBeInTheDocument();
  });

  it("only songs have a chart tab", async () => {
    const user = userEvent.setup();
    render(
      <ItemEditor title="Add item" onSave={vi.fn()} onCancel={() => {}} />,
    );
    expect(screen.queryByRole("tab", { name: "Chart" })).toBeNull();
    await user.selectOptions(screen.getByLabelText("Type"), "Song");
    expect(screen.getByRole("tab", { name: "Chart" })).toBeInTheDocument();
  });

  it("the library marks songs that have a chart", async () => {
    const services = testServices();
    const repos = services.repositories;
    await repos.items.create({
      name: "Harbour song",
      type: "song",
      status: "learning",
      keys: [],
      tags: [],
      chart: { source: "[G]Morning" },
    });
    await repos.items.create({
      name: "Plain song",
      type: "song",
      status: "learning",
      keys: [],
      tags: [],
    });
    renderWithServices(<Library />, services);
    const list = await screen.findByRole("list", { name: "Library items" });
    const row = (name: string) =>
      within(list).getByText(name).closest("li") as HTMLElement;
    expect(within(row("Harbour song")).getByText("Chart")).toBeInTheDocument();
    expect(within(row("Plain song")).queryByText("Chart")).toBeNull();
  });
});

describe("Chord charts: capo (CHD-3)", () => {
  it("the capo picker is saved with the chart and shown in the preview", async () => {
    const user = userEvent.setup();
    const { onSave } = renderSong("{key: G}\n[G]Morning [D]light");
    await user.click(screen.getByRole("tab", { name: "Chart" }));
    expect(screen.getByLabelText("Capo")).toHaveValue("");
    await user.selectOptions(screen.getByLabelText("Capo"), "Fret 2");
    expect(
      screen.getByText("Capo 2 · shapes in G, sounds in A"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        chart: { source: "{key: G}\n[G]Morning [D]light", capo: 2 },
      }),
      undefined,
    );
  });
});

describe("Chord charts: song length (CHD-5)", () => {
  it("the song length is saved with the chart, and a wrong one is caught", async () => {
    const user = userEvent.setup();
    const { onSave } = renderSong("[G]Morning [D]light");
    await user.click(screen.getByRole("tab", { name: "Chart" }));
    const length = screen.getByLabelText("Song length");
    await user.type(length, "3:75");
    expect(length).toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();

    await user.clear(length);
    await user.type(length, "4:05");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        chart: { source: "[G]Morning [D]light", durationSeconds: 245 },
      }),
      undefined,
    );
  });
});
