import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TEST_NOW, renderWithServices, testServices } from "../test/services";
import { Library } from "./Library";

describe("Library: add an item", () => {
  it("adding an item shows it in the library", async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole("button", { name: "Add item" }));
    expect(screen.getByRole("radio", { name: "◐ Learning" })).toBeChecked();
    await user.type(screen.getByLabelText("Name"), "A Dorian, position 5");
    const keys = screen.getByRole("group", { name: "Keys" });
    // A new scale starts with every key (LIB-10); keep only A and D.
    for (const b of within(keys).getAllByRole("button", { pressed: true }))
      await user.click(b);
    await user.click(within(keys).getByRole("button", { name: "A" }));
    await user.click(within(keys).getByRole("button", { name: "D" }));
    await user.type(screen.getByLabelText("Tempo (bpm)"), "96");
    await user.type(screen.getByLabelText("Add tag"), "Alt picking{Enter}");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const list = await screen.findByRole("list", { name: "Library items" });
    const row = within(list)
      .getByText("A Dorian, position 5")
      .closest("li") as HTMLElement;
    expect(within(row).getByText("Learning")).toBeInTheDocument();
    expect(within(row).getByText("New")).toBeInTheDocument();
    expect(within(row).getByText("no goal")).toHaveClass("muted");

    const [saved] = await services.repositories.items.list();
    expect(saved).toMatchObject({
      name: "A Dorian, position 5",
      status: "learning",
      keys: ["D", "A"],
      currentKey: "D",
      tempo: 96,
      tags: ["alt picking"],
    });
  });

  it("shows a message and keeps the form open when the name is empty", async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole("button", { name: "Add item" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Give it a name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(await services.repositories.items.list()).toEqual([]);
  });

  it("rejects a tempo outside 20 to 400 bpm", async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole("button", { name: "Add item" }));
    await user.type(screen.getByLabelText("Name"), "Spider exercise");
    await user.type(screen.getByLabelText("Target tempo (bpm)"), "500");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Tempo should be 20–400 bpm.")).toBeInTheDocument();
    expect(await services.repositories.items.list()).toEqual([]);
  });
});

describe("Library: edit an item", () => {
  async function withItem() {
    const services = testServices();
    const created = await services.repositories.items.create({
      name: "A Dorian, position 5",
      type: "scale",
      status: "learning",
      keys: ["A", "D"],
      currentKey: "D",
      tempo: 96,
      targetTempo: 120,
      tags: ["alt picking"],
    });
    renderWithServices(<Library />, services);
    return { services, created };
  }

  it("editing an item saves the new tempo", async () => {
    const user = userEvent.setup();
    const { services, created } = await withItem();

    await user.click(
      await screen.findByRole("button", { name: "A Dorian, position 5" }),
    );
    expect(
      screen.getByRole("heading", { name: "Edit item" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("A Dorian, position 5");
    const keys = screen.getByRole("group", { name: "Keys" });
    expect(within(keys).getByRole("button", { name: "A" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(keys).getByRole("button", { name: "D" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(keys).getByRole("button", { name: "E" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByLabelText("Current key")).toHaveValue("D");
    const tempo = screen.getByLabelText("Tempo (bpm)");
    expect(tempo).toHaveValue(96);

    await user.clear(tempo);
    await user.type(tempo, "104");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("104 / 120 bpm")).toBeInTheDocument();
    const saved = await services.repositories.items.get(created.id);
    expect(saved?.tempo).toBe(104);
    expect(saved?.currentKey).toBe("D");
    expect(saved?.createdAt).toBe(created.createdAt);
    expect((saved?.updatedAt ?? "") > created.updatedAt).toBe(true);
  });

  it("cancel leaves the item unchanged", async () => {
    const user = userEvent.setup();
    const { services, created } = await withItem();

    await user.click(
      await screen.findByRole("button", { name: "A Dorian, position 5" }),
    );
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Something else");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      await screen.findByRole("button", { name: "A Dorian, position 5" }),
    ).toBeInTheDocument();
    expect(await services.repositories.items.get(created.id)).toEqual(created);
  });

  it("clearing the target tempo removes it", async () => {
    const user = userEvent.setup();
    const { services, created } = await withItem();

    await user.click(
      await screen.findByRole("button", { name: "A Dorian, position 5" }),
    );
    await user.clear(screen.getByLabelText("Target tempo (bpm)"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("no goal")).toBeInTheDocument();
    expect(
      (await services.repositories.items.get(created.id))?.targetTempo,
    ).toBeUndefined();
  });

  it("edits use the same validation as adding", async () => {
    const user = userEvent.setup();
    const { services, created } = await withItem();

    await user.click(
      await screen.findByRole("button", { name: "A Dorian, position 5" }),
    );
    await user.clear(screen.getByLabelText("Name"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Give it a name.")).toBeInTheDocument();
    expect(await services.repositories.items.get(created.id)).toEqual(created);
  });
});

describe("Library: remove an item", () => {
  async function openItem() {
    const user = userEvent.setup();
    const services = testServices();
    const item = await services.repositories.items.create({
      name: "A Dorian",
      type: "scale",
      status: "known",
      keys: [],
      tags: [],
    });
    renderWithServices(<Library />, services);
    await user.click(await screen.findByRole("button", { name: "A Dorian" }));
    return { user, services, item };
  }

  it("removing asks for confirmation", async () => {
    const { user, services, item } = await openItem();

    await user.click(screen.getByRole("button", { name: "Remove" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent(
      "Remove A Dorian from your library? Past sessions keep their history.",
    );

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(await services.repositories.items.get(item.id)).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );

    expect(await screen.findByText("Removed A Dorian.")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "A Dorian" }),
    ).not.toBeInTheDocument();
    const stored = await services.repositories.items.get(item.id, {
      includeDeleted: true,
    });
    expect(stored?.deletedAt).toBeDefined();
  });

  it("undo restores a removed item", async () => {
    const { user, services, item } = await openItem();

    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Undo" }));

    expect(
      await screen.findByRole("button", { name: "A Dorian" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Removed A Dorian.")).not.toBeInTheDocument();
    expect(
      (await services.repositories.items.get(item.id))?.deletedAt,
    ).toBeUndefined();
  });

  it("the undo note goes after 10 seconds", async () => {
    const { user } = await openItem();
    await user.click(screen.getByRole("button", { name: "Remove" }));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await user.click(
        within(screen.getByRole("alertdialog")).getByRole("button", {
          name: "Remove",
        }),
      );
      await screen.findByText("Removed A Dorian.");
      act(() => {
        vi.advanceTimersByTime(10_000);
      });
      expect(screen.queryByText("Removed A Dorian.")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Library: switch between Known and Learning", () => {
  it("tapping the chip switches Learning to Known", async () => {
    const user = userEvent.setup();
    const services = testServices();
    const item = await services.repositories.items.create({
      name: "Minor blues lick",
      type: "lick",
      status: "learning",
      keys: [],
      tempo: 90,
      targetTempo: 100,
      tags: [],
    });
    renderWithServices(<Library />, services);

    const list = await screen.findByRole("list", { name: "Library items" });
    await user.click(within(list).getByRole("button", { name: "Learning" }));

    expect(
      await within(list).findByRole("button", { name: "Known" }),
    ).toHaveClass("chip--known");
    const saved = await services.repositories.items.get(item.id);
    expect(saved?.status).toBe("known");
    expect(saved?.statusChangedAt).toBe("2026-11-30T09:00:00.000Z");
  });

  it("asks for a goal when an item becomes Learning without one", async () => {
    const user = userEvent.setup();
    const services = testServices();
    await services.repositories.items.create({
      name: "Spider exercise",
      type: "exercise",
      status: "known",
      keys: [],
      tags: [],
    });
    renderWithServices(<Library />, services);

    const list = await screen.findByRole("list", { name: "Library items" });
    await user.click(within(list).getByRole("button", { name: "Known" }));
    await user.click(
      await screen.findByRole("button", { name: "Set a goal tempo?" }),
    );

    expect(
      screen.getByRole("heading", { name: "Edit item" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "◐ Learning" })).toBeChecked();
  });
});

describe("Library: browse", () => {
  const day = 86_400_000;
  async function seeded() {
    const services = testServices();
    const items = services.repositories.items;
    const ago = (d: number) =>
      new Date(TEST_NOW.getTime() - d * day).toISOString();
    await items.create({
      name: "A Dorian",
      type: "scale",
      status: "learning",
      keys: [],
      tags: ["alt picking"],
      lastPlayedAt: ago(14),
    });
    await items.create({
      name: "Spider exercise",
      type: "exercise",
      status: "known",
      keys: [],
      tags: [],
      lastPlayedAt: ago(3),
    });
    await items.create({
      name: "Blues lick",
      type: "lick",
      status: "learning",
      keys: [],
      tags: ["bends"],
      lastPlayedAt: ago(1),
    });
    renderWithServices(<Library />, services);
    return services;
  }

  const rowNames = () =>
    within(screen.getByRole("list", { name: "Library items" }))
      .getAllByRole("listitem")
      .map((li) => li.querySelector(".library__name")?.textContent);

  it("due items show days in the alert colour, most overdue first", async () => {
    await seeded();
    // Learning items start at 2 days, Known at 7 (GEN-8): only A Dorian is due.
    expect(await screen.findByText("14 days")).toHaveClass("alert");
    expect(screen.getByText("3 days")).not.toHaveClass("alert");
    expect(screen.getByText("1 day")).not.toHaveClass("alert");
    expect(rowNames()).toEqual(["A Dorian", "Blues lick", "Spider exercise"]);
  });

  it("filtering by Learning hides Known items", async () => {
    const user = userEvent.setup();
    await seeded();
    await user.click(
      await screen.findByRole("button", { name: "Learning", pressed: false }),
    );
    expect(rowNames()).toEqual(["A Dorian", "Blues lick"]);
    await user.click(screen.getByRole("button", { name: "Due" }));
    expect(rowNames()).toEqual(["A Dorian"]);
  });

  it("search filters by name and tag, and sort by name", async () => {
    const user = userEvent.setup();
    await seeded();
    await user.type(await screen.findByLabelText("Search"), "bend");
    expect(rowNames()).toEqual(["Blues lick"]);
    await user.clear(screen.getByLabelText("Search"));
    await user.selectOptions(screen.getByLabelText("Sort"), "name");
    expect(rowNames()).toEqual(["A Dorian", "Blues lick", "Spider exercise"]);
  });

  it("empty library shows the add prompt", async () => {
    const user = userEvent.setup();
    renderWithServices(<Library />);
    expect(
      await screen.findByText(
        "Nothing here yet. Add the first thing you're working on.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add item" }));
    expect(
      screen.getByRole("heading", { name: "Add item" }),
    ).toBeInTheDocument();
  });
});

describe("Library: keys", () => {
  it("picked keys are stored as ASCII and shown with symbols", async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole("button", { name: "Add item" }));
    await user.type(screen.getByLabelText("Name"), "Mixolydian run");
    await user.selectOptions(screen.getByLabelText("Type"), "Lick");
    for (const b of within(
      screen.getByRole("group", { name: "Keys" }),
    ).getAllByRole("button", { pressed: true }))
      await user.click(b);
    const keys = screen.getByRole("group", { name: "Keys" });
    expect(
      within(keys)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual([
      "C",
      "C♯",
      "D♭",
      "D",
      "D♯",
      "E♭",
      "E",
      "F",
      "F♯",
      "G♭",
      "G",
      "G♯",
      "A♭",
      "A",
      "A♯",
      "B♭",
      "B",
    ]);
    await user.click(within(keys).getByRole("button", { name: "B♭" }));
    await user.click(within(keys).getByRole("button", { name: "C♯" }));
    expect(screen.getByLabelText("Current key")).toHaveTextContent("C♯");
    await user.selectOptions(screen.getByLabelText("Current key"), "B♭");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const list = await screen.findByRole("list", { name: "Library items" });
    expect(within(list).getByText("Lick · B♭")).toBeInTheDocument();
    const [saved] = await services.repositories.items.list();
    expect(saved).toMatchObject({ keys: ["C#", "Bb"], currentKey: "Bb" });
  });

  it("reads typed MVP keys and flags names that are not keys", async () => {
    const user = userEvent.setup();
    const services = testServices();
    await services.repositories.items.create({
      name: "Old lick",
      type: "lick",
      status: "learning",
      keys: ["bb", "H"],
      currentKey: "bb",
      tags: [],
    });
    renderWithServices(<Library />, services);

    await user.click(await screen.findByRole("button", { name: "Old lick" }));
    const keys = screen.getByRole("group", { name: "Keys" });
    expect(within(keys).getByRole("button", { name: "B♭" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Not a key: H")).toBeInTheDocument();

    await user.click(within(keys).getByRole("button", { name: "H" }));
    expect(screen.queryByText("Not a key: H")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("list", { name: "Library items" });
    const [saved] = await services.repositories.items.list();
    expect(saved).toMatchObject({ keys: ["Bb"], currentKey: "Bb" });
  });
});

describe("Library: genre", () => {
  it("genre suggestions include genres already used", async () => {
    const user = userEvent.setup();
    const services = testServices();
    await services.repositories.items.create({
      name: "Cissy strut",
      type: "song",
      status: "learning",
      keys: [],
      tags: [],
      genre: "Second line",
    });
    renderWithServices(<Library />, services);

    await user.click(await screen.findByRole("button", { name: "Add item" }));
    const options = [
      ...screen.getByTestId("genre-suggestions").querySelectorAll("option"),
    ].map((o) => o.value);
    expect(options.slice(0, 3)).toEqual(["Second line", "Blues", "Rock"]);
    expect(options).toContain("Latin");
  });

  it("genre shows on the library row", async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole("button", { name: "Add item" }));
    await user.type(screen.getByLabelText("Name"), "Shuffle riff");
    await user.selectOptions(screen.getByLabelText("Type"), "Lick");
    await user.type(screen.getByLabelText("Genre"), "blues");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const list = await screen.findByRole("list", { name: "Library items" });
    expect(within(list).getByText("Lick · Blues · C")).toBeInTheDocument();
    const [saved] = await services.repositories.items.list();
    expect(saved?.genre).toBe("Blues");
  });
});

describe("Library: clearing a genre", () => {
  it("a cleared genre is removed from the item", async () => {
    const user = userEvent.setup();
    const services = testServices();
    const created = await services.repositories.items.create({
      name: "Shuffle riff",
      type: "lick",
      status: "learning",
      keys: [],
      tags: [],
      genre: "Blues",
    });
    renderWithServices(<Library />, services);
    await user.click(
      await screen.findByRole("button", { name: "Shuffle riff" }),
    );
    await user.clear(screen.getByLabelText("Genre"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("list", { name: "Library items" });
    expect(
      (await services.repositories.items.get(created.id))?.genre,
    ).toBeUndefined();
  });
});
