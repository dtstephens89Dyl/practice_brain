import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithServices, testServices } from "../test/services";
import { ItemEditor } from "./ItemEditor";
import { Library } from "./Library";

// alphaTab is mocked at the module boundary: the app only loads it through notation/alphatab.
const created: FakeApi[] = [];
class FakeApi {
  tex = vi.fn();
  load = vi.fn();
  play = vi.fn();
  stop = vi.fn();
  playbackSpeed = 1;
  playerReady = { on: vi.fn() };
  playerStateChanged = { on: vi.fn() };
  destroy = vi.fn();
  error = { on: vi.fn() };
  renderFinished = { on: vi.fn() };
  // NOT-6: the editor picks spot bars by dragging on a saved score.
  beatMouseDown = { on: vi.fn() };
  beatMouseMove = { on: vi.fn() };
  beatMouseUp = { on: vi.fn() };
  scoreLoaded = {
    on: vi.fn((handler: (score: { tracks: { name: string }[] }) => void) => {
      this.loaded = handler;
    }),
  };
  loaded?: (score: { tracks: { name: string }[] }) => void;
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

const LICK = '\\title "Test lick" 5.3 7.3 8.3 | 5.2 7.2 8.2';

describe("Score tab", () => {
  it("alphaTex input renders a preview", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ItemEditor title="Add item" onSave={onSave} onCancel={() => {}} />);
    await user.type(screen.getByLabelText("Name"), "Test lick");
    await user.click(screen.getByRole("tab", { name: "Score" }));
    expect(
      screen.getByText("Type alphaTex to see notation and tab here."),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("alphaTex"), {
      target: { value: LICK },
    });
    expect(
      await screen.findByRole("img", { name: "Score preview" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(created.at(-1)?.tex).toHaveBeenCalledWith(LICK));
    expect(created.at(-1)?.settings).toMatchObject({
      display: { staveProfile: 1 },
    });

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Test lick",
        score: { kind: "alphatex", source: LICK },
      }),
      undefined,
    );
  });

  it("a name error brings the Details tab back", async () => {
    const user = userEvent.setup();
    render(
      <ItemEditor title="Add item" onSave={vi.fn()} onCancel={() => {}} />,
    );
    await user.click(screen.getByRole("tab", { name: "Score" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("tab", { name: "Details" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Give it a name.")).toBeInTheDocument();
  });
});

/** A few bytes standing in for a Guitar Pro file; alphaTab is mocked, so they are never parsed. */
const GP_BYTES = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);

describe("Score files", () => {
  it("attaching a file links it to the item", async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);
    await user.click(await screen.findByRole("button", { name: "Add item" }));
    await user.type(screen.getByLabelText("Name"), "Test exercise");
    await user.click(screen.getByRole("tab", { name: "Score" }));

    await user.upload(
      screen.getByLabelText("Attach a file"),
      new File([GP_BYTES], "test-exercise.gp", {
        type: "application/octet-stream",
      }),
    );
    expect(await screen.findByText("test-exercise.gp")).toBeInTheDocument();
    expect(
      await screen.findByRole("img", { name: "Score preview" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(created.at(-1)?.load).toHaveBeenCalled());
    expect(created.at(-1)?.load.mock.calls.at(-1)?.[1]).toEqual([0]);

    // A two-track file offers a track picker; the choice re-renders and is saved.
    act(() =>
      created
        .at(-1)
        ?.loaded?.({ tracks: [{ name: "Lead" }, { name: "Rhythm" }] }),
    );
    await user.selectOptions(await screen.findByLabelText("Track"), "Rhythm");
    await waitFor(() =>
      expect(created.at(-1)?.load.mock.calls.at(-1)?.[1]).toEqual([1]),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("list", { name: "Library items" });
    const [item] = await services.repositories.items.list();
    expect(item?.score).toMatchObject({
      kind: "file",
      fileName: "test-exercise.gp",
      format: "gp",
      track: 1,
    });
    const fileId = item?.score?.kind === "file" ? item.score.fileId : "";
    const stored = await services.repositories.scoreFiles.get(fileId);
    expect(stored).toMatchObject({
      itemId: item?.id,
      fileName: "test-exercise.gp",
    });
    expect(Array.from(stored?.data ?? [])).toEqual(Array.from(GP_BYTES));
  });

  it("the file picker offers .mxl, MusicXML and Guitar Pro files", async () => {
    // applyAccept is on: userEvent drops any file the input's accept list would grey out.
    for (const name of [
      "etude.mxl",
      "etude.musicxml",
      "etude.xml",
      "etude.gp",
      "etude.gp4",
    ]) {
      const user = userEvent.setup({ applyAccept: true });
      const { unmount } = render(
        <ItemEditor title="Add item" onSave={vi.fn()} onCancel={() => {}} />,
      );
      await user.click(screen.getByRole("tab", { name: "Score" }));
      await user.upload(
        screen.getByLabelText("Attach a file"),
        new File([GP_BYTES], name),
      );
      expect(await screen.findByText(name)).toBeInTheDocument();
      unmount();
    }
  });

  it("refuses an unsupported file with a message", async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(
      <ItemEditor title="Add item" onSave={vi.fn()} onCancel={() => {}} />,
    );
    await user.click(screen.getByRole("tab", { name: "Score" }));
    await user.upload(
      screen.getByLabelText("Attach a file"),
      new File(["x"], "lick.pdf"),
    );
    expect(
      await screen.findByText("That file type isn't supported"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Attach a file")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("removing the score deletes the stored file", async () => {
    const user = userEvent.setup();
    const services = testServices();
    const { repositories } = services;
    const item = await repositories.items.create({
      name: "Test exercise",
      type: "exercise",
      status: "learning",
      keys: [],
      tags: [],
    });
    const file = await repositories.scoreFiles.create({
      itemId: item.id,
      fileName: "test-exercise.gp",
      format: "gp",
      data: GP_BYTES,
    });
    await repositories.items.update(item.id, {
      score: {
        kind: "file",
        fileId: file.id,
        fileName: file.fileName,
        format: "gp",
      },
    });
    renderWithServices(<Library />, services);

    await user.click(
      await screen.findByRole("button", { name: "Test exercise" }),
    );
    await user.click(screen.getByRole("tab", { name: "Score" }));
    await user.click(screen.getByRole("button", { name: "Remove score" }));
    expect(screen.getByLabelText("Attach a file")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("list", { name: "Library items" });
    expect((await repositories.items.get(item.id))?.score).toBeUndefined();
    expect(await repositories.scoreFiles.get(file.id)).toBeUndefined();
    const deleted = await repositories.scoreFiles.get(file.id, {
      includeDeleted: true,
    });
    expect(deleted?.data.length).toBe(0);
  });
});

describe("Generated scales", () => {
  it("changing the key regenerates the score", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ItemEditor title="Add item" onSave={onSave} onCancel={() => {}} />);
    await user.type(screen.getByLabelText("Name"), "Minor pentatonic box 1");
    await user.click(screen.getByRole("tab", { name: "Score" }));
    await user.selectOptions(
      screen.getByLabelText("Generate a scale"),
      "Minor pentatonic",
    );
    expect(screen.queryByLabelText("alphaTex")).not.toBeInTheDocument();

    // A minor pentatonic, position 1, starts on fret 5 of the low E.
    expect(
      await screen.findByRole("img", { name: "Score preview" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(created.at(-1)?.tex).toHaveBeenLastCalledWith(
        expect.stringContaining(
          '"A minor pentatonic" \\subtitle "Position 1" \\ks C :8 5.6 8.6',
        ),
      ),
    );

    // C minor pentatonic starts three frets higher, with three flats.
    await user.selectOptions(screen.getByLabelText("Key"), "C");
    await waitFor(() =>
      expect(created.at(-1)?.tex).toHaveBeenLastCalledWith(
        expect.stringContaining(
          '"C minor pentatonic" \\subtitle "Position 1" \\ks Eb :8 8.6 11.6',
        ),
      ),
    );

    await user.selectOptions(screen.getByLabelText("Position"), "Position 2");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "scale",
        score: {
          kind: "generated-scale",
          scale: "minor-pentatonic",
          key: "C",
          position: 2,
        },
      }),
      undefined,
    );
  });

  it("only scale items offer a generated scale", async () => {
    const user = userEvent.setup();
    render(
      <ItemEditor title="Add item" onSave={vi.fn()} onCancel={() => {}} />,
    );
    await user.selectOptions(screen.getByLabelText("Type"), "Song");
    await user.click(screen.getByRole("tab", { name: "Score" }));
    expect(screen.queryByLabelText("Generate a scale")).not.toBeInTheDocument();
    expect(screen.getByLabelText("alphaTex")).toBeInTheDocument();
  });
});
