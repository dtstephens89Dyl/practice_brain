import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ItemEditor } from "./ItemEditor";

function renderEditor(props: Partial<Parameters<typeof ItemEditor>[0]> = {}) {
  const onSave = vi.fn();
  render(
    <ItemEditor
      title="Add item"
      onSave={onSave}
      onCancel={() => {}}
      {...props}
    />,
  );
  return { onSave };
}

describe("Item editor: major or minor (LIB-7)", () => {
  it("a song cannot be saved without major or minor", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText("Name"), "Slow blues in E");
    await user.selectOptions(screen.getByLabelText("Type"), "Song");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Choose Major or Minor")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.click(screen.getByRole("radio", { name: "Minor" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ type: "song", tonality: "minor" }),
      undefined,
    );
  });

  it("scales do not show the major or minor choice", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText("Name"), "A Dorian");
    expect(screen.queryByRole("group", { name: "Major or minor" })).toBeNull();

    // A tonality picked on a song is dropped when the type changes back.
    await user.selectOptions(screen.getByLabelText("Type"), "Song");
    await user.click(screen.getByRole("radio", { name: "Major" }));
    await user.selectOptions(screen.getByLabelText("Type"), "Scale");
    expect(screen.queryByRole("group", { name: "Major or minor" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).not.toHaveProperty("tonality");
  });

  it("a song saved before major or minor existed must choose one when edited", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor({
      title: "Edit item",
      initial: {
        name: "Old song",
        type: "song",
        status: "learning",
        keys: ["E"],
        tags: [],
      },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Choose Major or Minor")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe("Item editor: technique tags (LIB-8)", () => {
  it("tapping a preset chip adds and removes the tag", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText("Name"), "Sweep etude");
    const tags = screen.getByRole("group", { name: "Technique tags" });
    expect(
      within(tags).getAllByRole("button", { pressed: false }),
    ).toHaveLength(14);

    await user.click(
      within(tags).getByRole("button", { name: "sweep picking" }),
    );
    await user.click(within(tags).getByRole("button", { name: "legato" }));
    await user.click(
      within(tags).getByRole("button", { name: "sweep picking" }),
    );
    expect(
      within(tags).getByRole("button", { name: "legato" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.type(screen.getByLabelText("Add tag"), "  Double Stops {Enter}");
    expect(
      within(tags).getByRole("button", { name: "double stops" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tags: ["legato", "double stops"],
    });
  });

  it("my own tags appear as chips on other items", () => {
    renderEditor({
      library: [
        {
          id: "1",
          createdAt: "2026-11-01T00:00:00.000Z",
          updatedAt: "2026-11-01T00:00:00.000Z",
          name: "Travis tune",
          type: "song",
          status: "learning",
          keys: [],
          tags: ["travis picking"],
        },
      ],
    });
    const tags = screen.getByRole("group", { name: "Technique tags" });
    expect(
      within(tags).getByRole("button", { name: "travis picking" }),
    ).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Item editor: scale keys (LIB-10)", () => {
  const TWELVE = [
    "C",
    "Db",
    "D",
    "Eb",
    "E",
    "F",
    "F#",
    "G",
    "Ab",
    "A",
    "Bb",
    "B",
  ];

  it("a new scale starts with all twelve keys", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText("Name"), "G major, position 1");
    const keys = screen.getByRole("group", { name: "Keys" });
    expect(
      within(keys)
        .getAllByRole("button", { pressed: true })
        .map((b) => b.textContent),
    ).toEqual([
      "C",
      "D♭",
      "D",
      "E♭",
      "E",
      "F",
      "F♯",
      "G",
      "A♭",
      "A",
      "B♭",
      "B",
    ]);
    await user.click(within(keys).getByRole("button", { name: "F♯" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      keys: TWELVE.filter((k) => k !== "F#"),
      currentKey: "C",
    });
  });

  it("switching a new item to scale with no keys fills every key", async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.selectOptions(screen.getByLabelText("Type"), "Lick");
    const keys = screen.getByRole("group", { name: "Keys" });
    for (const b of within(keys).getAllByRole("button", { pressed: true }))
      await user.click(b);
    await user.selectOptions(screen.getByLabelText("Type"), "Scale");
    expect(within(keys).getAllByRole("button", { pressed: true })).toHaveLength(
      12,
    );
  });

  it("editing an existing scale keeps its keys", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor({
      title: "Edit item",
      initial: {
        name: "A Dorian",
        type: "scale",
        status: "learning",
        keys: ["A", "D"],
        tags: [],
      },
    });
    const keys = screen.getByRole("group", { name: "Keys" });
    expect(
      within(keys)
        .getAllByRole("button", { pressed: true })
        .map((b) => b.textContent),
    ).toEqual(["D", "A"]);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ keys: ["D", "A"] });
  });
});

describe("Item editor: focus (SES-9)", () => {
  it("every item has an optional focus of up to 80 characters", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText("Name"), "Spider");
    const focus = screen.getByLabelText("Focus");
    expect(focus).toHaveAttribute("maxLength", "80");
    expect(
      screen.getByText(
        "What should it sound like? e.g. Even 16ths across the string change.",
      ),
    ).toBeInTheDocument();
    await user.type(focus, "  Even 16ths  ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ focus: "Even 16ths" });
  });
});

describe("Item editor: rotate keys (GEN-7)", () => {
  it("rotate keys is on for a new scale and off for other types", async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    const rotate = screen.getByLabelText("Rotate keys");
    expect(rotate).toBeChecked();
    await user.selectOptions(screen.getByLabelText("Type"), "lick");
    expect(rotate).not.toBeChecked();
    await user.type(screen.getByLabelText("Name"), "Blues lick");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ rotateKeys: false });
  });
});
