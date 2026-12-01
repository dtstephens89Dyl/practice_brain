import type { ItemStatus, Repositories } from "@practice-brain/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithServices, testServices } from "../test/services";
import { Setup } from "./Setup";
import { SETUP_STORAGE_KEY } from "./setupPrefs";

async function addItems(
  repos: Repositories,
  status: ItemStatus,
  count: number,
) {
  for (let i = 1; i <= count; i++) {
    await repos.items.create({
      name: `${status === "known" ? "Known" : "Learning"} item ${i}`,
      type: "scale",
      status,
      keys: [],
      tags: [],
    });
  }
}

async function renderSetup(known = 10, learning = 10) {
  const services = testServices();
  await addItems(services.repositories, "known", known);
  await addItems(services.repositories, "learning", learning);
  renderWithServices(<Setup />, services);
  return services;
}

const setList = () =>
  within(screen.getByRole("list", { name: "Set list" })).getAllByRole(
    "listitem",
  );

afterEach(() => localStorage.clear());

describe("Setup: choose mode and length", () => {
  it("mode selector shows the split for each mode", async () => {
    await renderSetup();
    const modes = within(await screen.findByRole("group", { name: "Mode" }));
    expect(
      modes.getByRole("button", { name: /Just Play.*100\/0/ }),
    ).toBeInTheDocument();
    expect(
      modes.getByRole("button", { name: /Practice.*60\/40/ }),
    ).toBeInTheDocument();
    expect(
      modes.getByRole("button", { name: /Challenge.*20\/80/ }),
    ).toBeInTheDocument();
  });

  it("changing length regenerates the preview", async () => {
    const user = userEvent.setup();
    await renderSetup();
    expect(
      await screen.findByRole("button", { name: "30 min" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(setList()).toHaveLength(6);

    await user.click(screen.getByRole("button", { name: "60 min" }));
    expect(setList()).toHaveLength(12);

    await user.click(screen.getByRole("button", { name: /Just Play/ }));
    expect(setList().every((li) => li.textContent?.startsWith("Known"))).toBe(
      true,
    );
  });

  it("remembers the last mode and length", async () => {
    const user = userEvent.setup();
    const first = await renderSetup();
    await user.click(await screen.findByRole("button", { name: /Challenge/ }));
    await user.click(screen.getByRole("button", { name: "15 min" }));
    expect(JSON.parse(localStorage.getItem(SETUP_STORAGE_KEY) ?? "{}")).toEqual(
      {
        mode: "challenge",
        lengthMinutes: 15,
        filters: {},
      },
    );

    document.body.innerHTML = "";
    renderWithServices(<Setup />, first);
    expect(
      await screen.findByRole("button", { name: /Challenge/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "15 min" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("defaults to 30 minutes with no saved choice", async () => {
    await renderSetup();
    expect(
      await screen.findByRole("button", { name: "30 min" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shortfall message shows the actual split and start stays enabled", async () => {
    const user = userEvent.setup();
    await renderSetup(5, 1);
    await user.click(await screen.findByRole("button", { name: /Challenge/ }));
    await user.click(screen.getByRole("button", { name: "15 min" }));

    expect(
      screen.getByText("Only 1 Learning item. Challenge will be 67/33 today."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start session" })).toBeEnabled();
  });
});

describe("Setup: preview and reshuffle", () => {
  it("preview lists the generated items in order", async () => {
    const services = testServices();
    await services.repositories.items.create({
      name: "A Dorian",
      type: "scale",
      status: "known",
      keys: ["A", "D"],
      currentKey: "D",
      tempo: 112,
      tags: [],
    });
    await services.repositories.items.create({
      name: "Blues lick",
      type: "lick",
      status: "learning",
      keys: [],
      tempo: 90,
      targetTempo: 110,
      tags: [],
    });
    renderWithServices(<Setup />, services);

    const rows = within(
      await screen.findByRole("list", { name: "Set list" }),
    ).getAllByRole("listitem");
    // Known warm-up first.
    expect(rows[0]).toHaveTextContent("A Dorian");
    expect(rows[0]).toHaveTextContent("Known");
    expect(rows[0]).toHaveTextContent("D");
    expect(rows[0]).toHaveTextContent("112 bpm");
    expect(rows[1]).toHaveTextContent("Blues lick");
    expect(rows[1]).toHaveTextContent("Learning");
  });

  it("reshuffle uses a new seed", async () => {
    const user = userEvent.setup();
    const seeds: number[] = [];
    let next = 100;
    const services = testServices({
      newSeed: () => {
        seeds.push(next);
        return next++;
      },
    });
    await addItems(services.repositories, "known", 12);
    await addItems(services.repositories, "learning", 12);
    renderWithServices(<Setup />, services);

    const order = async () =>
      within(await screen.findByRole("list", { name: "Set list" }))
        .getAllByRole("listitem")
        .map((li) => li.textContent)
        .join("|");
    const before = await order();
    const seen = new Set([before]);
    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByRole("button", { name: "Reshuffle" }));
      seen.add(await order());
    }
    expect(seeds).toEqual([100, 101, 102, 103]);
    expect(seen.size).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: /Practice/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("start session saves the session and its planned entries", async () => {
    const user = userEvent.setup();
    const services = testServices({ newSeed: () => 7 });
    await addItems(services.repositories, "known", 6);
    await addItems(services.repositories, "learning", 6);
    let started: string | undefined;
    renderWithServices(<Setup onStarted={(id) => (started = id)} />, services);

    const planned = within(
      await screen.findByRole("list", { name: "Set list" }),
    )
      .getAllByRole("listitem")
      .map((li) => li.querySelector(".preview__name")?.textContent);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    const [session] = await services.repositories.sessions.list();
    expect(session).toMatchObject({
      mode: "practice",
      lengthMinutes: 30,
      seed: 7,
      status: "in-progress",
      startedAt: "2026-11-30T09:00:00.000Z",
    });
    expect(started).toBe(session?.id);
    const entries = await services.repositories.sessions.listEntries(
      session?.id ?? "",
    );
    const items = new Map(
      (await services.repositories.items.list()).map((i) => [i.id, i.name]),
    );
    expect(entries.map((e) => items.get(e.itemId))).toEqual(planned);
    expect(
      entries.every((e) => e.plannedSeconds === 300 && e.outcome === undefined),
    ).toBe(true);
    expect(entries.map((e) => e.position)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
