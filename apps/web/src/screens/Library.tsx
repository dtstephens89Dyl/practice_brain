import {
  CHART_IMPORT_ACCEPT,
  SCORE_FILE_MAX_BYTES,
  SCORE_FILE_MESSAGES,
  SCORE_IMPORT_ACCEPT,
  browseLibrary,
  importSummary,
  importedChartSong,
  importedSong,
  isChartFile,
  normalizeItem,
  validateImportFile,
  type SkippedFile,
  daysSincePlayed,
  isDue,
  makeSpot,
  nestSpots,
  otherStatus,
  spotsOf,
  statusPatch,
  type Item,
  type LibraryFilter,
  type LibrarySort,
  type NewItem,
  type ScoreRef,
  type SpotBars,
} from "@practice-brain/core";
import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { useServices } from "../app/AppContext";
import { markItemKnown } from "../app/markKnown";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { StatusChip } from "../components/StatusChip";
import { Toast } from "../components/Toast";
import { ItemEditor, type ScoreUpload } from "./ItemEditor";
import { readScoreInfo } from "../notation/readScore";
import { itemMeta } from "./labels";
import { TempoHistory } from "../components/TempoHistory";

/** The stored file a score links to (Guitar Pro / MusicXML, or a PDF), if any. */
function storedFileId(score: ScoreRef | undefined): string | undefined {
  return score?.kind === "file" || score?.kind === "pdf"
    ? score.fileId
    : undefined;
}

type Mode = { kind: "list" } | { kind: "add" } | { kind: "edit"; item: Item };

/** The last removal, for Undo: the item and any spots removed with it. */
interface Removed {
  item: Item;
  spots: Item[];
}

function tempoText(item: Item, onSetGoal?: () => void) {
  const now = item.tempo === undefined ? "—" : String(item.tempo);
  if (item.targetTempo !== undefined)
    return <>{`${now} / ${item.targetTempo} bpm`}</>;
  return (
    <>
      {`${now} bpm `}
      {item.status === "learning" &&
        (onSetGoal === undefined ? (
          <span className="muted">no goal</span>
        ) : (
          <button type="button" className="link" onClick={onSetGoal}>
            Set a goal tempo?
          </button>
        ))}
    </>
  );
}

const FILTERS: { value: LibraryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "known", label: "Known" },
  { value: "learning", label: "Learning" },
  { value: "due", label: "Due" },
];

/** Days since played; "New" if never played. Due items (GEN-8) show in --alert. */
function Played({ item, now }: { item: Item; now: Date }) {
  const days = daysSincePlayed(item, now);
  if (days === undefined) return <span className="library__played">New</span>;
  return (
    <span className={`library__played${isDue(item, now) ? " alert" : ""}`}>
      {days === 1 ? "1 day" : `${days} days`}
    </span>
  );
}

/** The practice library: every item as one ruled line. */
export function Library({
  initialFilter = "all",
}: { initialFilter?: LibraryFilter } = {}) {
  const { repositories, now } = useServices();
  const [items, setItems] = useState<Item[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [confirming, setConfirming] = useState(false);
  const [removed, setRemoved] = useState<Removed | null>(null);
  /** Items just switched to Learning without a goal: their row asks for one. */
  const [filter, setFilter] = useState<LibraryFilter>(initialFilter);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<LibrarySort>("due");
  const [askGoal, setAskGoal] = useState<ReadonlySet<string>>(new Set());
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string>();
  const dismissToast = useCallback(() => setRemoved(null), []);
  const cancelRemove = useCallback(() => setConfirming(false), []);

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    void repositories.items.list().then((list) => {
      if (live) setItems(list);
    });
    return () => {
      live = false;
    };
  }, [repositories, version]);

  /** Stores a chosen score file against an item and returns the link to it. */
  async function storeFile(
    itemId: string,
    upload: ScoreUpload,
  ): Promise<ScoreRef> {
    const { track, ...file } = upload;
    const stored = await repositories.scoreFiles.create({ ...file, itemId });
    // NOT-10: a PDF has no tracks and no format choice; alphaTab never reads it.
    if (stored.format === "pdf")
      return { kind: "pdf", fileId: stored.id, fileName: stored.fileName };
    return {
      kind: "file",
      fileId: stored.id,
      fileName: stored.fileName,
      format: stored.format,
      ...(track === undefined ? {} : { track }),
    };
  }

  async function add(item: NewItem, upload?: ScoreUpload) {
    const created = await repositories.items.create(item);
    if (upload !== undefined) {
      await repositories.items.update(created.id, {
        score: await storeFile(created.id, upload),
      });
    }
    reload();
    setMode({ kind: "list" });
  }

  /** NOT-5: each valid file becomes a Learning song with the file on track 1. */
  async function importScores(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (files.length === 0) return;
    setImporting(true);
    setImportResult(undefined);
    let imported = 0;
    const skipped: SkippedFile[] = [];
    for (const file of files) {
      // CHD-6: a chord chart file becomes a song with its chart.
      if (isChartFile(file.name)) {
        if (file.size > SCORE_FILE_MAX_BYTES) {
          skipped.push({
            fileName: file.name,
            reason: SCORE_FILE_MESSAGES.size,
          });
          continue;
        }
        let read;
        try {
          read = importedChartSong(await file.text(), file.name);
        } catch {
          skipped.push({
            fileName: file.name,
            reason: SCORE_FILE_MESSAGES.unreadable,
          });
          continue;
        }
        if ("error" in read) {
          skipped.push({ fileName: file.name, reason: read.error });
          continue;
        }
        await repositories.items.create(normalizeItem(read.item));
        imported += 1;
        continue;
      }
      // NOT-5 still skips PDFs: they have no title or tempo to read.
      const checked = validateImportFile(file);
      if ("error" in checked) {
        skipped.push({ fileName: file.name, reason: checked.error });
        continue;
      }
      const data = new Uint8Array(await file.arrayBuffer());
      let info;
      try {
        info = await readScoreInfo(data);
      } catch {
        skipped.push({
          fileName: file.name,
          reason: SCORE_FILE_MESSAGES.unreadable,
        });
        continue;
      }
      const created = await repositories.items.create(
        importedSong(info, file.name),
      );
      const score = await storeFile(created.id, {
        fileName: file.name,
        format: checked.format,
        data,
        track: 0,
      });
      await repositories.items.update(created.id, { score });
      imported += 1;
    }
    setImporting(false);
    setImportResult(importSummary(imported, skipped));
    reload();
  }

  async function toggleStatus(item: Item) {
    const next = otherStatus(item.status);
    if (next === "known") await markItemKnown(repositories, item, now());
    else
      await repositories.items.update(item.id, statusPatch(item, next, now()));
    setAskGoal((ids) => {
      const out = new Set(ids);
      if (next === "learning" && item.targetTempo === undefined)
        out.add(item.id);
      else out.delete(item.id);
      return out;
    });
    reload();
  }

  async function save(original: Item, item: NewItem, upload?: ScoreUpload) {
    const score =
      upload === undefined ? item.score : await storeFile(original.id, upload);
    // Fields the form can clear are sent as undefined so the update removes them.
    await repositories.items.update(original.id, {
      currentKey: undefined,
      tonality: undefined,
      genre: undefined,
      focus: undefined,
      fromMemory: undefined,
      chart: undefined,
      tempo: undefined,
      targetTempo: undefined,
      ...item,
      score,
      ...statusPatch(original, item.status, now()),
    });
    // A stored file the item no longer links to is deleted with its bytes.
    const old = original.score;
    // NOT-6: spots share their parent's file, so it stays while any item links to it.
    const shared = (fileId: string) =>
      (items ?? []).some(
        (i) => i.id !== original.id && storedFileId(i.score) === fileId,
      );
    const oldId = storedFileId(old);
    if (
      oldId !== undefined &&
      storedFileId(score) !== oldId &&
      !shared(oldId)
    ) {
      await repositories.scoreFiles.delete(oldId);
    }
    reload();
    setMode({ kind: "list" });
  }

  /** NOT-6: a problem spot from the parent's bars, listed under it. */
  async function addSpot(parent: Item, bars: SpotBars) {
    await repositories.items.create(makeSpot(parent, bars));
    reload();
    setMode({ kind: "list" });
  }

  /** Removes an item, and its spots too when `withSpots`; Undo brings them all back. */
  async function remove(item: Item, withSpots = false) {
    const spots = withSpots ? spotsOf(items ?? [], item.id) : [];
    for (const i of [item, ...spots]) await repositories.items.delete(i.id);
    setConfirming(false);
    setRemoved({ item, spots });
    reload();
    setMode({ kind: "list" });
  }

  async function undoRemove({ item, spots }: Removed) {
    for (const i of [item, ...spots]) await repositories.items.restore(i.id);
    setRemoved(null);
    reload();
  }

  if (mode.kind === "edit") {
    const { item } = mode;
    const spotCount = spotsOf(items ?? [], item.id).length;
    return (
      <main className="page">
        <ItemEditor
          title="Edit item"
          initial={item}
          library={items ?? []}
          onSave={(next, upload) => save(item, next, upload)}
          onCancel={() => setMode({ kind: "list" })}
          onRemove={() => setConfirming(true)}
          onMakeSpot={(bars) => addSpot(item, bars)}
        />
        <TempoHistory itemId={item.id} />
        {confirming && spotCount === 0 && (
          <ConfirmDialog
            message={`Remove ${item.name} from your library? Past sessions keep their history.`}
            confirmLabel="Remove"
            onConfirm={() => void remove(item)}
            onCancel={cancelRemove}
          />
        )}
        {confirming && spotCount > 0 && (
          <ConfirmDialog
            message={`Remove ${item.name} from your library? It has ${spotCount === 1 ? "a spot" : `${spotCount} spots`}. Remove ${spotCount === 1 ? "it" : "them"} too? Past sessions keep their history.`}
            confirmLabel="Remove spots too"
            onConfirm={() => void remove(item, true)}
            alternative={{
              label: "Keep spots",
              onClick: () => void remove(item),
            }}
            onCancel={cancelRemove}
          />
        )}
      </main>
    );
  }

  if (mode.kind === "add") {
    return (
      <main className="page">
        <ItemEditor
          title="Add item"
          library={items ?? []}
          onSave={add}
          onCancel={() => setMode({ kind: "list" })}
        />
      </main>
    );
  }

  const today = now();
  // NOT-6: spots sit under their parent when both are shown.
  const shown =
    items === null
      ? []
      : nestSpots(browseLibrary(items, { filter, query, sort }, today));
  return (
    <main className="page">
      <header className="page__header">
        <h1>Library</h1>
        {items !== null && (
          <label className="key library__import-key">
            {importing ? "Importing…" : "Import scores"}
            <input
              type="file"
              className="visually-hidden"
              multiple
              accept={`${SCORE_IMPORT_ACCEPT},${CHART_IMPORT_ACCEPT}`}
              disabled={importing}
              onChange={(e) => void importScores(e)}
            />
          </label>
        )}
        {items !== null && items.length > 0 && (
          <button
            type="button"
            className="key key--primary"
            onClick={() => setMode({ kind: "add" })}
          >
            Add item
          </button>
        )}
      </header>

      {importResult !== undefined && (
        <p className="library__import" role="status">
          {importResult}
        </p>
      )}

      {items !== null && items.length === 0 && (
        <div className="empty">
          <p>Nothing here yet. Add the first thing you're working on.</p>
          <button
            type="button"
            className="key key--primary"
            onClick={() => setMode({ kind: "add" })}
          >
            Add item
          </button>
        </div>
      )}

      {items !== null && items.length > 0 && (
        <div className="library__tools">
          <div className="filters" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className="filter"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="field field--inline">
            <label htmlFor="library-search">Search</label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name or tag"
            />
          </div>
          <div className="field field--inline">
            <label htmlFor="library-sort">Sort</label>
            <select
              id="library-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as LibrarySort)}
            >
              <option value="due">Most overdue first</option>
              <option value="name">Name</option>
            </select>
          </div>
        </div>
      )}

      {items !== null && items.length > 0 && shown.length === 0 && (
        <p className="muted">Nothing matches.</p>
      )}

      {shown.length > 0 && (
        <ul className="library" aria-label="Library items">
          {shown.map((item) => (
            <li
              key={item.id}
              className={`library__row${item.parentId !== undefined ? " library__row--spot" : ""}`}
            >
              <div className="library__title">
                <button
                  type="button"
                  className="library__name"
                  onClick={() => setMode({ kind: "edit", item })}
                >
                  {item.name}
                </button>
                <span className="library__meta">{itemMeta(item)}</span>
                {item.chart !== undefined && (
                  <span className="library__marker">Chart</span>
                )}
              </div>
              <StatusChip
                status={item.status}
                onToggle={() => void toggleStatus(item)}
              />
              <span className="library__tempo">
                {tempoText(
                  item,
                  askGoal.has(item.id)
                    ? () => setMode({ kind: "edit", item })
                    : undefined,
                )}
              </span>
              <Played item={item} now={today} />
            </li>
          ))}
        </ul>
      )}

      {removed !== null && (
        <Toast
          key={removed.item.id}
          message={
            removed.spots.length === 0
              ? `Removed ${removed.item.name}.`
              : `Removed ${removed.item.name} and its spots.`
          }
          actionLabel="Undo"
          onAction={() => void undoRemove(removed)}
          onDismiss={dismissToast}
        />
      )}
    </main>
  );
}
