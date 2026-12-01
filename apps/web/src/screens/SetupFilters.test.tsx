import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithServices, testServices } from "../test/services";
import { Setup } from "./Setup";
import { SETUP_STORAGE_KEY } from "./setupPrefs";

afterEach(() => localStorage.clear());

async function renderSetup(onStarted?: (id: string) => void) {
  const services = testServices();
  const { items } = services.repositories;
  await items.create({
    name: "Slow blues",
    type: "song",
    status: "known",
    genre: "Blues",
    tonality: "minor",
    keys: ["A", "E"],
    currentKey: "A",
    tags: ["bends"],
  });
  await items.create({
    name: "Jazz line",
    type: "lick",
    status: "learning",
    genre: "Jazz",
    keys: ["Bb"],
    tags: ["sweep picking"],
  });
  await items.create({
    name: "Rock riff",
    type: "lick",
    status: "learning",
    genre: "Rock",
    keys: ["E"],
    tags: ["bends"],
  });
  renderWithServices(<Setup onStarted={onStarted} />, services);
  return services;
}

const setList = () =>
  within(screen.getByRole("list", { name: "Set list" }))
    .getAllByRole("listitem")
    .map((li) => li.querySelector(".preview__name")?.textContent);

describe("Setup: filters (GEN-10)", () => {
  it("chosen filters are remembered", async () => {
    const user = userEvent.setup();
    const services = await renderSetup();
    const technique = await screen.findByRole("group", { name: "Technique" });
    expect(
      within(technique)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["bends", "sweep picking"]);
    await user.click(within(technique).getByRole("button", { name: "bends" }));
    expect([...setList()].sort()).toEqual(["Rock riff", "Slow blues"]);
    await user.click(
      within(screen.getByRole("group", { name: "Key" })).getByRole("button", {
        name: "E",
      }),
    );
    expect(screen.getByText("Only 2 items match your filters.")).toBeVisible();
    expect(
      JSON.parse(localStorage.getItem(SETUP_STORAGE_KEY) ?? "{}").filters,
    ).toEqual({
      tags: ["bends"],
      keys: ["E"],
    });

    // Opening Setup again keeps them.
    document.body.innerHTML = "";
    let started = "";
    renderWithServices(<Setup onStarted={(id) => (started = id)} />, services);
    const again = await screen.findByRole("group", { name: "Technique" });
    expect(
      within(again).getByRole("button", { name: "bends" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect([...setList()].sort()).toEqual(["Rock riff", "Slow blues"]);

    // The session saves its filters, and each entry plays in the chosen key.
    await user.click(screen.getByRole("button", { name: "Start session" }));
    await waitFor(() => expect(started).not.toBe(""));
    const session = await services.repositories.sessions.get(started);
    expect(session?.filters).toEqual({ tags: ["bends"], keys: ["E"] });
    const entries = await services.repositories.sessions.listEntries(started);
    expect(entries.map((e) => e.key)).toEqual(["E", "E"]);
  });
});
