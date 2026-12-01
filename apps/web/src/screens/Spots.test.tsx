import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithServices, testServices } from "../test/services";
import { Library } from "./Library";

type Beat = { voice: { bar: { index: number } } } | null;
type Handler<T> = (value: T) => void;
const emitter = <T,>() => {
  const handlers: Handler<T>[] = [];
  return {
    on: (h: Handler<T>) => handlers.push(h),
    fire: (v: T) => handlers.forEach((h) => h(v)),
  };
};

// alphaTab is mocked at the module boundary; the test drives its mouse events.
const created: FakeApi[] = [];
class FakeApi {
  tex = vi.fn();
  load = vi.fn();
  play = vi.fn();
  stop = vi.fn();
  playbackSpeed = 1;
  playerReady = emitter<undefined>();
  playerStateChanged = emitter<unknown>();
  destroy = vi.fn();
  error = emitter<unknown>();
  renderFinished = emitter<undefined>();
  scoreLoaded = emitter<{
    tempo: number;
    tracks: { name: string }[];
    masterBars: unknown[];
  }>();
  beatMouseDown = emitter<Beat>();
  beatMouseMove = emitter<Beat>();
  beatMouseUp = emitter<Beat>();
  constructor(
    public element: HTMLElement,
    public settings: unknown,
  ) {
    created.push(this);
  }
}
vi.mock("../notation/alphatab", () => ({
  loadAlphaTab: () =>
    Promise.resolve({
      AlphaTabApi: FakeApi,
      StaveProfile: { ScoreTab: 1 },
      synth: { PlayerState: { Playing: 1 } },
    }),
}));

const TUNE =
  '\\title "Night tune" 0.6 | 2.6 | 3.6 | 5.6 | 7.6 | 8.6 | 10.6 | 12.6 | 0.5 | 2.5 | 3.5 | 5.5';
const bar = (n: number): Beat => ({ voice: { bar: { index: n - 1 } } });

async function seeded() {
  const services = testServices();
  const parent = await services.repositories.items.create({
    name: "Night tune",
    type: "song",
    status: "known",
    keys: ["E"],
    currentKey: "E",
    tonality: "minor",
    genre: "Blues",
    tags: [],
    tempo: 100,
    targetTempo: 120,
    score: { kind: "alphatex", source: TUNE },
  });
  await services.repositories.items.create({
    name: "Another song",
    type: "song",
    status: "known",
    tonality: "major",
    keys: [],
    tags: [],
  });
  return { services, parent };
}

const rows = () =>
  within(screen.getByRole("list", { name: "Library items" }))
    .getAllByRole("listitem")
    .map((li) => li.querySelector(".library__name")?.textContent);

describe("Problem spots", () => {
  it("make a spot creates a learning item under its parent", async () => {
    const user = userEvent.setup();
    const { services, parent } = await seeded();
    renderWithServices(<Library />, services);
    await user.click(await screen.findByRole("button", { name: "Night tune" }));
    await user.click(screen.getByRole("tab", { name: "Score" }));
    await user.click(screen.getByRole("button", { name: "Make a spot" }));

    // Dragging from bar 12 back to bar 9 on the score fills in the bars.
    await waitFor(() => expect(created.length).toBeGreaterThan(0));
    const api = created.at(-1) as FakeApi;
    act(() => {
      api.scoreLoaded.fire({
        tempo: 120,
        tracks: [{ name: "Guitar" }],
        masterBars: Array(12),
      });
      api.beatMouseDown.fire(bar(12));
      api.beatMouseMove.fire(bar(10));
      api.beatMouseUp.fire(bar(9));
    });
    expect(screen.getByLabelText("Start bar")).toHaveValue(9);
    expect(screen.getByLabelText("End bar")).toHaveValue(12);

    // Past the end of the score isn't a spot.
    await user.clear(screen.getByLabelText("End bar"));
    await user.type(screen.getByLabelText("End bar"), "14");
    await user.click(screen.getByRole("button", { name: "Save spot" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a start bar and an end bar after it.",
    );
    await user.clear(screen.getByLabelText("End bar"));
    await user.type(screen.getByLabelText("End bar"), "12");
    await user.click(screen.getByRole("button", { name: "Save spot" }));

    expect(
      await screen.findByRole("button", { name: "Night tune · bars 9–12" }),
    ).toBeInTheDocument();
    expect(rows()).toEqual([
      "Another song",
      "Night tune",
      "Night tune · bars 9–12",
    ]);
    const spot = (await services.repositories.items.list()).find(
      (i) => i.parentId === parent.id,
    );
    expect(spot).toMatchObject({
      type: "song",
      status: "learning",
      currentKey: "E",
      tonality: "minor",
      genre: "Blues",
      tempo: 80,
      targetTempo: 120,
      bars: { start: 9, end: 12 },
    });
    const row = screen
      .getByRole("button", { name: "Night tune · bars 9–12" })
      .closest("li");
    expect(row).toHaveClass("library__row--spot");
  });

  it("removing a parent asks about its spots", async () => {
    const user = userEvent.setup();
    const { services, parent } = await seeded();
    const { items } = services.repositories;
    await items.create({ ...spotOf(parent.id, 1, 4) });
    await items.create({ ...spotOf(parent.id, 9, 12) });
    renderWithServices(<Library />, services);
    expect(await screen.findAllByRole("listitem")).toHaveLength(4);

    // Keep spots: only the parent goes.
    await user.click(screen.getByRole("button", { name: "Night tune" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("It has 2 spots. Remove them too?");
    await user.click(
      within(dialog).getByRole("button", { name: "Keep spots" }),
    );
    await waitFor(() => expect(rows()).toHaveLength(3));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(rows()).toHaveLength(4));

    // Remove spots too: all three go, and Undo brings all three back.
    await user.click(screen.getByRole("button", { name: "Night tune" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(screen.getByRole("button", { name: "Remove spots too" }));
    await waitFor(() => expect(rows()).toEqual(["Another song"]));
    expect(
      screen.getByText("Removed Night tune and its spots."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(rows()).toHaveLength(4));
  });
});

function spotOf(parentId: string, start: number, end: number) {
  return {
    name: `Night tune · bars ${start}–${end}`,
    type: "song" as const,
    status: "learning" as const,
    tonality: "minor" as const,
    keys: [],
    tags: [],
    parentId,
    bars: { start, end },
  };
}
