import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { seedSession } from "../../test/session";
import { renderWithServices } from "../../test/services";
import { SessionScreen } from "./SessionScreen";

vi.mock("../../notation/alphatab", () => ({
  loadAlphaTab: () => new Promise(() => {}),
}));

// Written for these tests; not from any published song.
const CHART = [
  "{title: Harbour}",
  "{duration: 2:30}",
  "[G]Morning li[C]ght",
  "[D]on the water",
].join("\n");

async function open() {
  const seeded = await seedSession(["Harbour song", "A Dorian"]);
  const id = seeded.itemIds[0] ?? "";
  await seeded.services.repositories.items.update(id, {
    type: "song",
    tonality: "major",
    keys: ["G"],
    currentKey: "G",
    chart: { source: CHART },
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole("button", { name: "Start item" });
  return { ...seeded, id };
}

const autoscroll = () => screen.getByRole("button", { name: "Autoscroll" });

describe("Autoscroll (CHD-5)", () => {
  it("A starts and stops autoscroll", async () => {
    const user = userEvent.setup();
    const { services, id } = await open();
    // Off when the item opens.
    expect(autoscroll()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Speed 100%")).toBeNull();

    await user.keyboard("a");
    expect(autoscroll()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Speed 100%")).toBeInTheDocument();
    // The chart reads as one column while it scrolls.
    expect(document.querySelector(".chart__viewport--scroll")).not.toBeNull();

    // "." is faster, "," slower; the speed is remembered on the song.
    await user.keyboard("..,");
    expect(screen.getByText("Speed 110%")).toBeInTheDocument();
    await waitFor(async () => {
      const item = await services.repositories.items.get(id);
      expect(item?.chart?.scrollSpeed).toBe(110);
    });

    await user.keyboard("a");
    expect(autoscroll()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Speed 110%")).toBeNull();
  });

  it("logging stops autoscroll", async () => {
    const user = userEvent.setup();
    await open();
    await user.keyboard(" ");
    await screen.findByRole("button", { name: /Done/ });
    await user.keyboard("a");
    expect(autoscroll()).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("2");
    await waitFor(() =>
      expect(autoscroll()).toHaveAttribute("aria-pressed", "false"),
    );
  });

  it("pausing stops autoscroll, and resuming leaves it stopped", async () => {
    const user = userEvent.setup();
    await open();
    await user.keyboard(" ");
    await user.keyboard("a");
    expect(autoscroll()).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{PageUp}");
    expect(autoscroll()).toHaveAttribute("aria-pressed", "false");
    await user.keyboard("{PageUp}");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(autoscroll()).toHaveAttribute("aria-pressed", "false");
  });
});
