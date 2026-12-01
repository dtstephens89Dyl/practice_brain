import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRepositories } from "@practice-brain/core";
import { describe, expect, it, vi } from "vitest";
import { TEST_NOW, renderWithServices, testServices } from "../test/services";
import { Home } from "./Home";

/** An in-progress session with `logged` of `count` entries logged. */
async function openSession(
  count: number,
  logged: number,
  startedAt = TEST_NOW,
) {
  const services = testServices();
  const { sessions } = services.repositories;
  const session = await sessions.create({
    mode: "practice",
    lengthMinutes: 30,
    seed: 1,
    status: "in-progress",
    startedAt: new Date(startedAt.getTime() - 20 * 60 * 1000).toISOString(),
  });
  const entries = await sessions.createEntries(
    Array.from({ length: count }, (_, position) => ({
      sessionId: session.id,
      itemId: crypto.randomUUID(),
      position,
      plannedSeconds: 300,
    })),
  );
  for (const entry of entries.slice(0, logged)) {
    await sessions.updateEntry(entry.id, { outcome: "done" });
  }
  return { services, sessionId: session.id };
}

describe("Home", () => {
  it("Home renders the app title", () => {
    renderWithServices(<Home />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Practice Brain" }),
    ).toBeInTheDocument();
  });

  it("offers to pick up an interrupted session", async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await openSession(7, 3);
    const onResume = vi.fn();
    renderWithServices(<Home onResume={onResume} />, services);
    expect(
      await screen.findByRole("heading", { name: "Pick up at item 4 of 7?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Resume" }));
    expect(onResume).toHaveBeenCalledWith(sessionId);
  });

  it("end session completes a played session and opens its wrap-up", async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await openSession(4, 1);
    const onWrapUp = vi.fn();
    renderWithServices(<Home onWrapUp={onWrapUp} />, services);
    await user.click(
      await screen.findByRole("button", { name: "End session" }),
    );
    await waitFor(() => expect(onWrapUp).toHaveBeenCalledWith(sessionId));
    const session = await services.repositories.sessions.get(sessionId);
    expect(session?.status).toBe("completed");
    expect(session?.endedAt).toBe(TEST_NOW.toISOString());
    expect(
      screen.queryByRole("button", { name: "Resume" }),
    ).not.toBeInTheDocument();
  });

  it("end session abandons an unplayed session and stays home", async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await openSession(4, 0);
    const onWrapUp = vi.fn();
    renderWithServices(<Home onWrapUp={onWrapUp} />, services);
    await user.click(
      await screen.findByRole("button", { name: "End session" }),
    );
    await waitFor(() =>
      expect(screen.queryByText(/Pick up/)).not.toBeInTheDocument(),
    );
    expect((await services.repositories.sessions.get(sessionId))?.status).toBe(
      "abandoned",
    );
    expect(onWrapUp).not.toHaveBeenCalled();
  });

  it("ticks the days with sessions", async () => {
    const services = testServices();
    const { sessions } = services.repositories;
    // TEST_NOW's own day, twice, and one abandoned session that doesn't count.
    for (const status of ["completed", "completed", "abandoned"] as const) {
      await sessions.create({
        mode: "practice",
        lengthMinutes: 15,
        seed: 1,
        status,
        startedAt: TEST_NOW.toISOString(),
      });
    }
    renderWithServices(<Home />, services);
    expect(await screen.findByText("2 sessions this week")).toBeInTheDocument();
    const today =
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][TEST_NOW.getDay()] ??
      "";
    const days = screen.getAllByRole("listitem");
    expect(days).toHaveLength(7);
    for (const day of days) {
      const ticked = day.textContent?.startsWith("✓") ?? false;
      expect(ticked).toBe(day.textContent?.includes(today) ?? false);
    }
    expect(screen.queryByText(/streak/i)).not.toBeInTheDocument();
  });

  it("gain tile shows the triangle and sign", async () => {
    // PRG-5: the gain is clean tempo now minus clean tempo 30 days ago, so the
    // first Nailed rep is logged 40 days back.
    let t = TEST_NOW.getTime() - 40 * 86_400_000;
    const services = testServices({
      repositories: createMemoryRepositories({
        now: () => new Date((t += 1000)),
        newId: () => crypto.randomUUID(),
      }),
    });
    const { items, sessions } = services.repositories;
    const item = await items.create({
      name: "A Dorian",
      type: "scale",
      status: "learning",
      keys: [],
      tags: [],
      tempo: 100,
      targetTempo: 132,
    });
    for (const tempoEnd of [100, 108]) {
      const session = await sessions.create({
        mode: "practice",
        lengthMinutes: 15,
        seed: tempoEnd,
        status: "completed",
        startedAt: new Date(t).toISOString(),
      });
      const [entry] = await sessions.createEntries([
        {
          sessionId: session.id,
          itemId: item.id,
          position: 0,
          plannedSeconds: 300,
        },
      ]);
      if (entry !== undefined)
        await sessions.updateEntry(entry.id, {
          outcome: "nailed",
          tempoStart: 100,
          tempoEnd,
        });
      t = TEST_NOW.getTime();
    }
    renderWithServices(<Home />, {
      ...services,
      now: () => new Date(TEST_NOW.getTime() + 60_000),
    });
    const value = await screen.findByText("▲ +8 bpm");
    expect(value).toHaveClass("kpi__value--up");
    expect(screen.getByText("Tempo gains, 30 days")).toBeInTheDocument();
  });

  it("mark known prompt appears on home", async () => {
    const user = userEvent.setup();
    const services = testServices();
    const { items, sessions } = services.repositories;
    const item = await items.create({
      name: "Spider exercise",
      type: "exercise",
      status: "learning",
      keys: [],
      tags: [],
      tempo: 120,
      targetTempo: 120,
    });
    for (const tempoEnd of [120, 124, 120]) {
      const session = await sessions.create({
        mode: "practice",
        lengthMinutes: 15,
        seed: tempoEnd,
        status: "completed",
        startedAt: TEST_NOW.toISOString(),
      });
      const [entry] = await sessions.createEntries([
        {
          sessionId: session.id,
          itemId: item.id,
          position: 0,
          plannedSeconds: 300,
        },
      ]);
      if (entry !== undefined)
        await sessions.updateEntry(entry.id, { outcome: "nailed", tempoEnd });
    }
    renderWithServices(<Home />, services);
    expect(
      await screen.findByRole("heading", {
        name: "Ready to mark Known? 3 sessions at goal.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Spider exercise")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mark Known" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Mark Known" }),
      ).not.toBeInTheDocument(),
    );
    const updated = await items.get(item.id);
    expect(updated?.status).toBe("known");
    expect(updated?.statusChangedAt).toBe(TEST_NOW.toISOString());
    // The move shows on the Known tile.
    const tile = screen.getByText("Moved to Known, 30 days").parentElement;
    expect(tile).toHaveTextContent("1");
  });

  it("home shows the four KPI tiles", async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    renderWithServices(<Home onStart={onStart} />);
    await screen.findByText("0 sessions this week");
    expect(document.querySelectorAll(".kpi")).toHaveLength(4);
    expect(
      screen.getByRole("heading", { name: "This week" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Tempo gains, 30 days")).toBeInTheDocument();
    expect(screen.getByText("Moved to Known, 30 days")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Library" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/0 Known/)).toBeInTheDocument();
    expect(screen.getByText(/0 Learning/)).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Start a session" });
    expect(start).toHaveClass("key--primary");
    await user.click(start);
    expect(onStart).toHaveBeenCalled();
  });

  it("home shows total and this week", async () => {
    // Two sessions last month and one this week (TEST_NOW is Monday 30 Nov).
    let t = TEST_NOW.getTime() - 30 * 86_400_000;
    const services = testServices({
      repositories: createMemoryRepositories({
        now: () => new Date((t += 1000)),
        newId: () => crypto.randomUUID(),
      }),
    });
    const { sessions } = services.repositories;
    const play = async (
      seconds: number[],
      outcome: "done" | "skipped" = "done",
    ) => {
      const session = await sessions.create({
        mode: "practice",
        lengthMinutes: 60,
        seed: 1,
        status: "completed",
        startedAt: new Date(t).toISOString(),
      });
      const entries = await sessions.createEntries(
        seconds.map((_, position) => ({
          sessionId: session.id,
          itemId: `item-${position}`,
          position,
          plannedSeconds: 300,
        })),
      );
      for (const [i, e] of entries.entries())
        await sessions.updateEntry(e.id, {
          outcome,
          actualSeconds: seconds[i],
        });
    };
    await play([20 * 3600, 3600]);
    await play([19 * 3600 + 5 * 60], "done");
    await play([600], "skipped");
    t = TEST_NOW.getTime();
    await play([3600, 3900]); // 2 h 5 min, with overtime
    renderWithServices(<Home />, {
      ...services,
      now: () => new Date(TEST_NOW.getTime() + 60_000),
    });
    expect(
      await screen.findByText("42 h 10 min practised"),
    ).toBeInTheDocument();
    expect(screen.getByText("2 h 5 min this week")).toBeInTheDocument();
  });
});
