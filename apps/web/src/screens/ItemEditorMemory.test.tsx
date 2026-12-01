import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ItemEditor } from "./ItemEditor";

vi.mock("../notation/alphatab", () => ({
  loadAlphaTab: () => new Promise(() => {}),
}));

describe("Item editor: play from memory (SES-11)", () => {
  it("play from memory is offered once the item has a score", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ItemEditor title="Add item" onSave={onSave} onCancel={() => {}} />);
    await user.type(screen.getByLabelText("Name"), "Blues lick");
    await user.click(screen.getByRole("tab", { name: "Score" }));
    expect(screen.queryByLabelText("Play from memory")).toBeNull();
    fireEvent.change(screen.getByLabelText("alphaTex"), {
      target: { value: "5.3 7.3" },
    });
    await user.click(screen.getByLabelText("Play from memory"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ fromMemory: true });
  });
});
