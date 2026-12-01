import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TEST_NOW, renderWithServices, testServices } from "../test/services";
import { Progress } from "./Progress";

async function seeded() {
  const services = testServices();
  const { items, sessions } = services.repositories;
  const add = (
    name: string,
    type: "scale" | "lick",
    tempo: number,
    status = "learning" as const,
  ) =>
    items.create({
      name,
      type,
      status,
      keys: [],
      tags: [],
      tempo,
      targetTempo: 120,
    });
  await add("A Dorian", "scale", 108); // 90%
  await add("Spider", "scale", 60); // 50%, but Nailed at 96: 80%
  const lick = await add("Blues lick", "lick", 72); // 60%
  await items.create({
    name: "No tempo",
    type: "scale",
    status: "known",
    keys: [],
    tags: [],
  });
  const spider = (await items.list()).find((i) => i.name === "Spider");
  const session = await sessions.create({
    mode: "practice",
    lengthMinutes: 15,
    seed: 1,
    status: "completed",
    startedAt: TEST_NOW.toISOString(),
  });
  const [e] = await sessions.createEntries([
    {
      sessionId: session.id,
      itemId: spider?.id ?? "",
      position: 0,
      plannedSeconds: 300,
    },
  ]);
  if (e !== undefined)
    await sessions.updateEntry(e.id, { outcome: "nailed", tempoEnd: 96 });
  return { services, lick };
}

const names = () =>
  within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);

describe("Progress", () => {
  it("progress table sorts by percent of goal", async () => {
    const user = userEvent.setup();
    const { services } = await seeded();
    renderWithServices(<Progress />, services);
    expect(
      await screen.findByText("Learning items at 77% of goal"),
    ).toBeInTheDocument();
    expect(names()).toEqual(["Blues lick", "Spider", "A Dorian"]);

    const spider = screen.getByRole("row", { name: /Spider/ });
    const cells = within(spider)
      .getAllByRole("cell")
      .map((c) => c.textContent);
    // Status, working, top (clean), target, % of goal.
    expect(cells.slice(0, 5)).toEqual(["◐ Learning", "60", "96", "120", "80%"]);

    await user.selectOptions(screen.getByLabelText("Sort"), "name");
    expect(names()).toEqual(["A Dorian", "Blues lick", "Spider"]);

    await user.click(screen.getByRole("button", { name: "Licks" }));
    expect(names()).toEqual(["Blues lick"]);
  });

  it("shows a card for each type", async () => {
    const services = testServices();
    const { items, sessions } = services.repositories;
    const song = (
      name: string,
      status: "known" | "learning",
      fromMemory: boolean,
    ) =>
      items.create({
        name,
        type: "song",
        status,
        keys: [],
        tags: [],
        fromMemory,
      });
    const a = await song("Song A", "known", true);
    await song("Song B", "learning", true);
    await song("Song C", "learning", false);
    await items.create({
      name: "Scale",
      type: "scale",
      status: "known",
      keys: [],
      tags: [],
    });
    const session = await sessions.create({
      mode: "practice",
      lengthMinutes: 15,
      seed: 1,
      status: "completed",
      startedAt: TEST_NOW.toISOString(),
    });
    const [e] = await sessions.createEntries([
      { sessionId: session.id, itemId: a.id, position: 0, plannedSeconds: 300 },
    ]);
    if (e !== undefined)
      await sessions.updateEntry(e.id, {
        outcome: "nailed",
        actualSeconds: 600,
      });
    renderWithServices(<Progress />, services);

    const card = (name: string) => screen.getByRole("region", { name });
    expect(
      await screen.findByRole("heading", { name: "Songs" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Songs", "Scales", "Licks", "Exercises"]);
    expect(within(card("Songs")).getByText(/1 Known/)).toBeInTheDocument();
    expect(within(card("Songs")).getByText(/2 Learning/)).toBeInTheDocument();
    expect(
      within(card("Songs")).getByText("10 min this month"),
    ).toBeInTheDocument();
    expect(
      within(card("Songs")).getByText("From memory: 1 of 2"),
    ).toBeInTheDocument();
    expect(
      within(card("Scales")).getByText("0 min this month"),
    ).toBeInTheDocument();
    expect(
      within(card("Scales")).queryByText(/From memory/),
    ).not.toBeInTheDocument();
  });
});
