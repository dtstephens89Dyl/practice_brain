import {
  FOCUS_MAX_LENGTH,
  ITEM_TYPES,
  KEYS,
  SCALE_DEFAULT_KEYS,
  SCALES,
  SCALE_KEYS,
  SCORE_FILE_ACCEPT,
  SPOT_MESSAGES,
  cleanTags,
  formatDuration,
  formatKey,
  genreChoices,
  hasErrors,
  isScaleId,
  isScaleKey,
  normalizeItem,
  parseDuration,
  positionCount,
  positionLabel,
  readKey,
  rotatesKeys,
  sortKeys,
  tagChoices,
  validateItem,
  validBars,
  type Item,
  type ItemErrors,
  type ItemStatus,
  type ItemType,
  type NewItem,
  type PositionSystem,
  type Tonality,
  type ScaleId,
  type ScoreFileFormat,
  type ScoreRef,
  type SpotBars,
  validateScoreFile,
  SCORE_FILE_MESSAGES,
  toChordPro,
  type ItemChart,
} from "@practice-brain/core";
import {
  useCallback,
  useId,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import { ChartView } from "../chart/ChartView";
import { ChipPicker } from "../components/ChipPicker";
import { ItemScore } from "../notation/ItemScore";
import { LazyScoreView } from "../notation/LazyScoreView";
import { PdfView } from "../notation/PdfView";
import { canOpenPdf } from "../notation/pdf";
import { generatedSource } from "../notation/generatedSource";
import { TONALITY_LABELS, TYPE_LABELS } from "./labels";

/** A score file chosen in the editor, not yet stored. */
export interface ScoreUpload {
  fileName: string;
  format: ScoreFileFormat;
  data: Uint8Array;
  track?: number;
}

/** A stored file: one alphaTab reads, or a PDF (NOT-10). */
type FileRef = Extract<ScoreRef, { kind: "file" | "pdf" }>;

/** The file on the Score tab: one already stored, or one just chosen. */
type AttachedFile =
  | { kind: "stored"; ref: FileRef }
  | { kind: "upload"; upload: ScoreUpload };

/** Form values as typed. Numbers stay strings until save. */
interface FormValues {
  name: string;
  type: ItemType;
  status: ItemStatus;
  /** Stored spellings (ASCII); names that are not keys are kept as typed. */
  keys: string[];
  currentKey: string;
  /** Songs only; '' until chosen. */
  tonality: Tonality | "";
  genre: string;
  focus: string;
  tempo: string;
  targetTempo: string;
  /** Stored form: lowercase, trimmed. */
  tags: string[];
  /** alphaTex typed on the Score tab. */
  scoreTex: string;
  /** A generated scale (scale items only); '' when none. */
  scale: ScaleId | "";
  scaleKey: string;
  /** Position as "system:number", e.g. "caged:1" or "3nps:4". */
  scalePosition: string;
  /** Hide the score in sessions until Peek (SES-11). */
  fromMemory: boolean;
  /** Move to the next key after each play (GEN-7). */
  rotateKeys: boolean;
  /** Songs only: the chord chart as ChordPro (CHD-1). */
  chartSource: string;
  /** CHD-3: capo fret as typed; '' = as the chart says. */
  chartCapo: string;
  /** CHD-5: the song's length as typed ("3:30"); '' = none. */
  chartLength: string;
}

const EMPTY: FormValues = {
  name: "",
  type: "scale",
  status: "learning",
  // The default type is Scale, and a new scale starts with every key (LIB-10).
  keys: [...SCALE_DEFAULT_KEYS],
  currentKey: "",
  tonality: "",
  genre: "",
  focus: "",
  tempo: "",
  targetTempo: "",
  tags: [],
  scoreTex: "",
  scale: "",
  scaleKey: "A",
  scalePosition: "caged:1",
  fromMemory: false,
  rotateKeys: true,
  chartSource: "",
  chartCapo: "",
  chartLength: "",
};

/** The generator's key: the item's current or first key when it is one, else A. */
function defaultScaleKey(item?: Partial<NewItem>): string {
  const key = item?.currentKey ?? item?.keys?.[0];
  return key !== undefined && (SCALE_KEYS as readonly string[]).includes(key)
    ? key
    : "A";
}

export function toFormValues(item?: Partial<NewItem>): FormValues {
  if (item === undefined) return EMPTY;
  return {
    name: item.name ?? "",
    type: item.type ?? "scale",
    status: item.status ?? "learning",
    keys: sortKeys(cleanKeys(item.keys ?? [])),
    currentKey: item.currentKey === undefined ? "" : readKey(item.currentKey),
    tonality: item.tonality ?? "",
    genre: item.genre ?? "",
    focus: item.focus ?? "",
    tempo: item.tempo?.toString() ?? "",
    targetTempo: item.targetTempo?.toString() ?? "",
    tags: cleanTags(item.tags ?? []),
    scoreTex: item.score?.kind === "alphatex" ? item.score.source : "",
    fromMemory: item.fromMemory === true,
    rotateKeys: rotatesKeys({
      type: item.type ?? "scale",
      rotateKeys: item.rotateKeys,
    }),
    chartSource: item.chart?.source ?? "",
    chartCapo: item.chart?.capo?.toString() ?? "",
    chartLength:
      item.chart?.durationSeconds === undefined
        ? ""
        : formatDuration(item.chart.durationSeconds),
    ...(item.score?.kind === "generated-scale" && isScaleId(item.score.scale)
      ? {
          scale: item.score.scale,
          scaleKey: isScaleKey(item.score.key)
            ? item.score.key
            : defaultScaleKey(item),
          scalePosition: `${item.score.system ?? "caged"}:${item.score.position}`,
        }
      : {
          scale: "" as const,
          scaleKey: defaultScaleKey(item),
          scalePosition: "caged:1",
        }),
  };
}

/** Known spellings in their stored form ("bb" → "Bb"), without repeats. */
const cleanKeys = (keys: readonly string[]) =>
  keys.map(readKey).filter((k, i, all) => k !== "" && all.indexOf(k) === i);

const isKey = (k: string) => (KEYS as readonly string[]).includes(k);
const toBpm = (s: string) => (s.trim() === "" ? undefined : Number(s));

/** The item the form describes. Fields the form doesn't show come from `base`. */
function toItem(v: FormValues, base?: NewItem, file?: AttachedFile): NewItem {
  return {
    ...base,
    name: v.name,
    type: v.type,
    status: v.status,
    keys: v.keys,
    currentKey: v.currentKey === "" ? undefined : v.currentKey,
    tonality: v.type === "song" && v.tonality !== "" ? v.tonality : undefined,
    genre: v.genre,
    focus: v.focus,
    tempo: toBpm(v.tempo),
    targetTempo: toBpm(v.targetTempo),
    tags: v.tags,
    score: toScore(v, file),
    chart:
      v.type === "song" && v.chartSource.trim() !== ""
        ? toChart(v, base)
        : undefined,
    rotateKeys: v.rotateKeys,
    fromMemory:
      v.fromMemory && (file !== undefined || toScore(v) !== undefined)
        ? true
        : undefined,
  };
}

/** The chart as saved: its text and, when one is picked, the capo (CHD-3). */
function toChart(v: FormValues, base?: NewItem): ItemChart {
  const chart: ItemChart = { ...base?.chart, source: v.chartSource };
  if (v.chartCapo === "") delete chart.capo;
  else chart.capo = Number(v.chartCapo);
  const seconds = parseDuration(v.chartLength);
  if (seconds === undefined) delete chart.durationSeconds;
  else chart.durationSeconds = seconds;
  return chart;
}

function parsePosition(value: string): {
  system: PositionSystem;
  position: number;
} {
  const [system, position] = value.split(":");
  return {
    system: system === "3nps" ? "3nps" : "caged",
    position: Number(position) || 1,
  };
}

/**
 * A stored file wins, then a generated scale (scale items only), then typed
 * alphaTex. Clearing all three removes the score.
 */
function toScore(v: FormValues, file?: AttachedFile): ScoreRef | undefined {
  if (file?.kind === "stored") return file.ref;
  if (v.type === "scale" && v.scale !== "") {
    const { system, position } = parsePosition(v.scalePosition);
    return {
      kind: "generated-scale",
      scale: v.scale,
      key: v.scaleKey,
      position,
      ...(system === "caged" ? {} : { system }),
    };
  }
  if (v.scoreTex.trim() !== "") return { kind: "alphatex", source: v.scoreTex };
  return undefined;
}

function initialFile(item?: Partial<NewItem>): AttachedFile | undefined {
  return item?.score?.kind === "file" || item?.score?.kind === "pdf"
    ? { kind: "stored", ref: item.score }
    : undefined;
}

function withTrack(file: AttachedFile, track: number): AttachedFile {
  if (file.kind === "upload")
    return { kind: "upload", upload: { ...file.upload, track } };
  if (file.ref.kind === "pdf") return file;
  return { kind: "stored", ref: { ...file.ref, track } };
}

function fileName(file: AttachedFile): string {
  return file.kind === "stored" ? file.ref.fileName : file.upload.fileName;
}

function fileTrack(file: AttachedFile): number {
  if (file.kind === "stored")
    return file.ref.kind === "file" ? (file.ref.track ?? 0) : 0;
  return file.upload.track ?? 0;
}

type EditorTab = "details" | "score" | "chart";

/** CHD-3: capo frets offered on the Chart tab. */
const CAPO_FRETS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const TAB_LABELS: Record<EditorTab, string> = {
  details: "Details",
  score: "Score",
  chart: "Chart",
};

function GeneratedPreview({
  score,
  previewPlayback,
}: {
  score: Extract<ScoreRef, { kind: "generated-scale" }>;
  previewPlayback: { tempo?: number };
}) {
  const source = generatedSource(score);
  if (source === undefined) return null;
  return (
    <LazyScoreView
      source={source}
      label="Score preview"
      playback={previewPlayback}
    />
  );
}

interface ItemEditorProps {
  title: string;
  /** The item being edited; omit to add a new one. */
  initial?: NewItem;
  /**
   * Saves the item. A newly chosen score file comes as `upload`; the caller
   * stores it and links it. A stored file no longer on `item.score` was removed.
   */
  onSave: (item: NewItem, upload?: ScoreUpload) => Promise<void> | void;
  onCancel: () => void;
  /** Shown when editing: asks to remove the item. */
  onRemove?: () => void;
  /** The library, for tags (and later genres) already in use. */
  library?: readonly Item[];
  /**
   * NOT-6: offered on the Score tab of a saved item with an alphaTex or file
   * score; creates a problem spot from the chosen bars.
   */
  onMakeSpot?: (bars: SpotBars) => Promise<void> | void;
}

/** Add or edit an item. Validation follows LIB-1; errors keep the form open. */
export function ItemEditor({
  title,
  initial,
  onSave,
  onCancel,
  onRemove,
  library = [],
  onMakeSpot,
}: ItemEditorProps) {
  const [values, setValues] = useState<FormValues>(() => toFormValues(initial));
  const [errors, setErrors] = useState<ItemErrors>({});
  const [saving, setSaving] = useState(false);
  const [chosenTab, setTab] = useState<EditorTab>("details");
  const [file, setFile] = useState<AttachedFile | undefined>(() =>
    initialFile(initial),
  );
  const [fileError, setFileError] = useState<string>();
  const [tracks, setTracks] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const id = useId();

  const onTracks = useCallback((names: string[]) => setTracks(names), []);

  // NOT-6: a spot is made from the saved score, by bar numbers or by dragging.
  const savedScore = initial?.score;
  const canSpot =
    onMakeSpot !== undefined &&
    initial?.parentId === undefined &&
    (savedScore?.kind === "alphatex" || savedScore?.kind === "file");
  const [spot, setSpot] = useState<{
    start: string;
    end: string;
    error?: string;
  }>();
  const [barCount, setBarCount] = useState<number>();
  const pickBars = useCallback(
    (bars: SpotBars) =>
      setSpot((s) =>
        s === undefined
          ? s
          : { start: String(bars.start), end: String(bars.end) },
      ),
    [],
  );
  const spotProps = canSpot
    ? { onBars: pickBars, onBarCount: setBarCount }
    : {};

  async function saveSpot() {
    if (spot === undefined || onMakeSpot === undefined) return;
    const bars = { start: Number(spot.start), end: Number(spot.end) };
    if (spot.start === "" || spot.end === "" || !validBars(bars, barCount)) {
      setSpot({ ...spot, error: SPOT_MESSAGES.bars });
      return;
    }
    await onMakeSpot(bars);
  }

  async function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (chosen === undefined) return;
    const checked = validateScoreFile(chosen);
    if ("error" in checked) {
      setFileError(checked.error);
      return;
    }
    const data = new Uint8Array(await chosen.arrayBuffer());
    // NOT-10: a PDF is only kept when pdf.js can open it.
    if (checked.format === "pdf" && !(await canOpenPdf(data))) {
      setFileError(SCORE_FILE_MESSAGES.pdf);
      return;
    }
    setFileError(undefined);
    setTracks([]);
    setFile({
      kind: "upload",
      upload: { fileName: chosen.name, format: checked.format, data },
    });
  }

  function removeFile() {
    setFile(undefined);
    setTracks([]);
  }

  // CHD-1: only songs have a Chart tab.
  const tabs: EditorTab[] =
    values.type === "song"
      ? ["details", "score", "chart"]
      : ["details", "score"];
  const tab = tabs.includes(chosenTab) ? chosenTab : "details";

  /** CHD-1: pasted chords over words goes in as ChordPro. */
  function pasteChart(e: ClipboardEvent<HTMLTextAreaElement>) {
    const text = e.clipboardData.getData("text/plain");
    const converted = toChordPro(text);
    if (converted === text) return;
    e.preventDefault();
    const box = e.currentTarget;
    const { selectionStart, selectionEnd, value } = box;
    set(
      "chartSource",
      value.slice(0, selectionStart) + converted + value.slice(selectionEnd),
    );
  }

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const preview = toScore(values, file);
  /** Previews play at the tempo typed on the Details tab. */
  const tempoValue = toBpm(values.tempo);
  const previewPlayback = {
    tempo:
      tempoValue !== undefined && Number.isFinite(tempoValue)
        ? tempoValue
        : undefined,
  };
  const generated = preview?.kind === "generated-scale" ? preview : undefined;

  const keyOptions = values.keys;
  const notKeys = values.keys.filter((k) => !isKey(k));

  function toggleKey(key: string) {
    setValues((v) => ({
      ...v,
      keys: v.keys.includes(key)
        ? v.keys.filter((k) => k !== key)
        : sortKeys([...v.keys, key]),
    }));
  }

  const tagOptions = cleanTags([...tagChoices(library), ...values.tags]);

  function toggleTag(tag: string) {
    setValues((v) => ({
      ...v,
      tags: v.tags.includes(tag)
        ? v.tags.filter((t) => t !== tag)
        : [...v.tags, tag],
    }));
  }

  function addTag() {
    const [tag] = cleanTags([newTag]);
    if (tag !== undefined)
      setValues((v) => ({ ...v, tags: cleanTags([...v.tags, tag]) }));
    setNewTag("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const item = toItem(values, initial, file);
    const found = validateItem(item);
    setErrors(found);
    if (hasErrors(found)) {
      setTab("details");
      return;
    }
    if (lengthInvalid) {
      setTab("chart");
      return;
    }
    setSaving(true);
    try {
      await onSave(
        normalizeItem(item),
        file?.kind === "upload" ? file.upload : undefined,
      );
    } finally {
      setSaving(false);
    }
  }

  /** CHD-5: a typed song length that isn't one, e.g. "3:75". */
  const lengthInvalid =
    values.type === "song" &&
    values.chartLength.trim() !== "" &&
    parseDuration(values.chartLength) === undefined;

  const field = (name: keyof ItemErrors) => ({
    "aria-invalid": errors[name] !== undefined,
    "aria-describedby":
      errors[name] !== undefined ? `${id}-${name}-error` : undefined,
  });
  const error = (name: keyof ItemErrors) =>
    errors[name] === undefined ? null : (
      <p className="field__error" id={`${id}-${name}-error`}>
        {errors[name]}
      </p>
    );

  return (
    <form
      className="sheet editor"
      onSubmit={submit}
      noValidate
      aria-labelledby={`${id}-title`}
    >
      <h1 id={`${id}-title`}>{title}</h1>

      <div className="tabs" role="tablist" aria-label="Item">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${id}-tab-${t}`}
            className="tab"
            aria-selected={tab === t}
            aria-controls={`${id}-panel`}
            onClick={() => setTab(t)}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${tab}`}
        className="editor__panel"
      >
        {tab === "details" && (
          <>
            <div className="field">
              <label htmlFor={`${id}-name`}>Name</label>
              <input
                id={`${id}-name`}
                value={values.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="A Dorian, position 5"
                autoFocus
                {...field("name")}
              />
              {error("name")}
            </div>

            <div className="field">
              <label htmlFor={`${id}-focus`}>Focus</label>
              <input
                id={`${id}-focus`}
                value={values.focus}
                maxLength={FOCUS_MAX_LENGTH}
                onChange={(e) =>
                  set("focus", e.target.value.slice(0, FOCUS_MAX_LENGTH))
                }
                placeholder="Even 16ths across the string change"
                aria-describedby={`${id}-focus-hint`}
              />
              <p className="editor__hint" id={`${id}-focus-hint`}>
                What should it sound like? e.g. Even 16ths across the string
                change.
              </p>
            </div>

            <div className="editor__row">
              <div className="field">
                <label htmlFor={`${id}-type`}>Type</label>
                <select
                  id={`${id}-type`}
                  value={values.type}
                  onChange={(e) => {
                    const type = e.target.value as ItemType;
                    setValues((v) => ({
                      ...v,
                      type,
                      // A new item switched to Scale with no keys gets every key.
                      keys:
                        initial === undefined &&
                        type === "scale" &&
                        v.keys.length === 0
                          ? [...SCALE_DEFAULT_KEYS]
                          : v.keys,
                      // Rotation is on by default for scales only (GEN-7).
                      rotateKeys:
                        initial === undefined ? type === "scale" : v.rotateKeys,
                    }));
                  }}
                >
                  {ITEM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="field">
                <legend>Status</legend>
                <div className="segmented">
                  {(["learning", "known"] as const).map((s) => (
                    <label key={s}>
                      <input
                        type="radio"
                        name={`${id}-status`}
                        value={s}
                        checked={values.status === s}
                        onChange={() => set("status", s)}
                      />
                      <span className="glyph">{s === "known" ? "●" : "◐"}</span>
                      {s === "known" ? " Known" : " Learning"}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <ChipPicker
              legend="Keys"
              options={[...KEYS, ...notKeys].map((k) => ({
                value: k,
                label: formatKey(k),
              }))}
              selected={values.keys}
              invalid={notKeys}
              onToggle={toggleKey}
              describedBy={notKeys.length > 0 ? `${id}-keys-error` : undefined}
            />
            {notKeys.length > 0 && (
              <p className="field__error" id={`${id}-keys-error`}>
                Not a key: {notKeys.join(", ")}
              </p>
            )}

            {values.type === "song" && (
              <fieldset
                className="field"
                aria-invalid={errors.tonality !== undefined}
                aria-describedby={
                  errors.tonality !== undefined
                    ? `${id}-tonality-error`
                    : undefined
                }
              >
                <legend>Major or minor</legend>
                <div className="segmented">
                  {(["major", "minor"] as const).map((t) => (
                    <label key={t}>
                      <input
                        type="radio"
                        name={`${id}-tonality`}
                        value={t}
                        checked={values.tonality === t}
                        onChange={() => set("tonality", t)}
                      />
                      {TONALITY_LABELS[t]}
                    </label>
                  ))}
                </div>
                {error("tonality")}
              </fieldset>
            )}

            <div className="editor__row">
              <div className="field">
                <label htmlFor={`${id}-current-key`}>Current key</label>
                <select
                  id={`${id}-current-key`}
                  value={
                    keyOptions.includes(values.currentKey)
                      ? values.currentKey
                      : ""
                  }
                  onChange={(e) => set("currentKey", e.target.value)}
                  disabled={keyOptions.length === 0}
                >
                  <option value="">
                    {keyOptions.length === 0 ? "Add keys first" : "First key"}
                  </option>
                  {keyOptions.map((k) => (
                    <option key={k} value={k}>
                      {formatKey(k)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field editor__check">
                <label>
                  <input
                    type="checkbox"
                    checked={values.rotateKeys}
                    onChange={(e) => set("rotateKeys", e.target.checked)}
                  />
                  Rotate keys
                </label>
                <p className="editor__hint">
                  Move to the next key each time it's played.
                </p>
              </div>
            </div>

            <div className="editor__row">
              <div className="field">
                <label htmlFor={`${id}-tempo`}>Tempo (bpm)</label>
                <input
                  id={`${id}-tempo`}
                  type="number"
                  inputMode="numeric"
                  value={values.tempo}
                  onChange={(e) => set("tempo", e.target.value)}
                  {...field("tempo")}
                />
                {error("tempo")}
              </div>
              <div className="field">
                <label htmlFor={`${id}-target`}>Target tempo (bpm)</label>
                <input
                  id={`${id}-target`}
                  type="number"
                  inputMode="numeric"
                  value={values.targetTempo}
                  onChange={(e) => set("targetTempo", e.target.value)}
                  {...field("targetTempo")}
                />
                {error("targetTempo")}
              </div>
            </div>

            <div className="field">
              <label htmlFor={`${id}-genre`}>Genre</label>
              <input
                id={`${id}-genre`}
                list={`${id}-genres`}
                value={values.genre}
                onChange={(e) => set("genre", e.target.value)}
                placeholder="Blues"
                autoComplete="off"
              />
              <datalist id={`${id}-genres`} data-testid="genre-suggestions">
                {genreChoices(library).map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <ChipPicker
              legend="Technique tags"
              options={tagOptions.map((t) => ({ value: t, label: t }))}
              selected={values.tags}
              onToggle={toggleTag}
            >
              <span className="chip-picker__add">
                <input
                  aria-label="Add tag"
                  placeholder="Add tag"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                />
                <button
                  type="button"
                  className="key key--quiet"
                  onClick={addTag}
                  disabled={newTag.trim() === ""}
                >
                  Add
                </button>
              </span>
            </ChipPicker>
          </>
        )}
        {tab === "score" && canSpot && spot === undefined && (
          <div className="editor__spot">
            <button
              type="button"
              className="key key--quiet"
              onClick={() => setSpot({ start: "", end: "" })}
            >
              Make a spot
            </button>
            <p className="editor__hint">
              Turn the bars that keep going wrong into their own item.
            </p>
          </div>
        )}
        {tab === "score" && canSpot && spot !== undefined && (
          <fieldset className="editor__spot">
            <legend>Make a spot</legend>
            <div className="editor__spot-row">
              <div className="field">
                <label htmlFor={`${id}-spot-start`}>Start bar</label>
                <input
                  id={`${id}-spot-start`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={barCount}
                  value={spot.start}
                  onChange={(e) =>
                    setSpot({
                      ...spot,
                      start: e.target.value,
                      error: undefined,
                    })
                  }
                  aria-invalid={spot.error !== undefined}
                />
              </div>
              <div className="field">
                <label htmlFor={`${id}-spot-end`}>End bar</label>
                <input
                  id={`${id}-spot-end`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={barCount}
                  value={spot.end}
                  onChange={(e) =>
                    setSpot({ ...spot, end: e.target.value, error: undefined })
                  }
                  aria-invalid={spot.error !== undefined}
                />
              </div>
              <button
                type="button"
                className="key"
                onClick={() => void saveSpot()}
              >
                Save spot
              </button>
              <button
                type="button"
                className="key key--quiet"
                onClick={() => setSpot(undefined)}
              >
                Cancel
              </button>
            </div>
            {spot.error !== undefined ? (
              <p className="field__error" role="alert">
                {spot.error}
              </p>
            ) : (
              <p className="editor__hint">
                Or drag across the bars on the score.
              </p>
            )}
          </fieldset>
        )}
        {tab === "score" &&
          (file !== undefined || toScore(values) !== undefined) && (
            <div className="editor__check">
              <label>
                <input
                  type="checkbox"
                  checked={values.fromMemory}
                  onChange={(e) => set("fromMemory", e.target.checked)}
                />
                Play from memory
              </label>
              <p className="editor__hint">
                Sessions hide the score until you peek.
              </p>
            </div>
          )}
        {tab === "score" && file !== undefined && (
          <>
            <div className="editor__file">
              <p className="editor__file-name">{fileName(file)}</p>
              <button
                type="button"
                className="key key--quiet"
                onClick={removeFile}
              >
                Remove score
              </button>
            </div>
            {tracks.length > 1 && (
              <div className="field">
                <label htmlFor={`${id}-track`}>Track</label>
                <select
                  id={`${id}-track`}
                  value={fileTrack(file)}
                  onChange={(e) =>
                    setFile(withTrack(file, Number(e.target.value)))
                  }
                >
                  {tracks.map((name, i) => (
                    <option key={i} value={i}>
                      {name.trim() === "" ? `Track ${i + 1}` : name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {file.kind === "stored" ? (
              <ItemScore
                score={file.ref}
                label="Score preview"
                playback={previewPlayback}
                onTracks={onTracks}
                {...spotProps}
              />
            ) : file.upload.format === "pdf" ? (
              <PdfView data={file.upload.data} label="Score preview" />
            ) : (
              <LazyScoreView
                source={{
                  kind: "bytes",
                  data: file.upload.data,
                  track: file.upload.track,
                }}
                label="Score preview"
                playback={previewPlayback}
                onTracks={onTracks}
              />
            )}
          </>
        )}
        {tab === "score" && file === undefined && values.type === "scale" && (
          <div className="editor__row">
            <div className="field">
              <label htmlFor={`${id}-scale`}>Generate a scale</label>
              <select
                id={`${id}-scale`}
                value={values.scale}
                onChange={(e) => {
                  const scale = e.target.value as ScaleId | "";
                  setValues((v) => ({
                    ...v,
                    scale,
                    // Pentatonic scales have no 3-notes-per-string positions.
                    scalePosition:
                      scale !== "" &&
                      parsePosition(v.scalePosition).system === "3nps" &&
                      positionCount(scale, "3nps") === 0
                        ? "caged:1"
                        : v.scalePosition,
                  }));
                }}
              >
                <option value="">None</option>
                {SCALES.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </div>
            {values.scale !== "" && (
              <>
                <div className="field">
                  <label htmlFor={`${id}-scale-key`}>Key</label>
                  <select
                    id={`${id}-scale-key`}
                    value={values.scaleKey}
                    onChange={(e) => set("scaleKey", e.target.value)}
                  >
                    {SCALE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {formatKey(k)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`${id}-scale-position`}>Position</label>
                  <select
                    id={`${id}-scale-position`}
                    value={values.scalePosition}
                    onChange={(e) => set("scalePosition", e.target.value)}
                  >
                    {(["caged", "3nps"] as const).flatMap((system) =>
                      Array.from(
                        {
                          length: positionCount(
                            values.scale as ScaleId,
                            system,
                          ),
                        },
                        (_, i) => (
                          <option
                            key={`${system}:${i + 1}`}
                            value={`${system}:${i + 1}`}
                          >
                            {positionLabel(i + 1, system)}
                          </option>
                        ),
                      ),
                    )}
                  </select>
                </div>
              </>
            )}
          </div>
        )}
        {tab === "score" && generated !== undefined && (
          <GeneratedPreview
            score={generated}
            previewPlayback={previewPlayback}
          />
        )}
        {tab === "score" && file === undefined && generated === undefined && (
          <>
            <div className="field">
              <label htmlFor={`${id}-file`}>Attach a file</label>
              <input
                id={`${id}-file`}
                type="file"
                accept={SCORE_FILE_ACCEPT}
                onChange={(e) => void chooseFile(e)}
                aria-invalid={fileError !== undefined}
                aria-describedby={
                  fileError !== undefined ? `${id}-file-error` : undefined
                }
              />
              {fileError !== undefined && (
                <p className="field__error" id={`${id}-file-error`}>
                  {fileError}
                </p>
              )}
              <p className="editor__hint">
                Guitar Pro (.gp, .gpx, .gp3, .gp4, .gp5), MusicXML (.musicxml,
                .xml, .mxl) or PDF, up to 10 MB.
              </p>
            </div>
            <div className="field">
              <label htmlFor={`${id}-tex`}>alphaTex</label>
              <textarea
                id={`${id}-tex`}
                className="editor__tex"
                value={values.scoreTex}
                onChange={(e) => set("scoreTex", e.target.value)}
                placeholder={'\\title "Lick" 5.3 7.3 8.3 | 5.2 7.2 8.2'}
                rows={5}
                spellCheck={false}
              />
            </div>
            {values.scoreTex.trim() === "" ? (
              <p className="editor__hint">
                Type alphaTex to see notation and tab here.
              </p>
            ) : (
              <LazyScoreView
                source={{ kind: "tex", tex: values.scoreTex }}
                label="Score preview"
                playback={previewPlayback}
                {...spotProps}
              />
            )}
          </>
        )}
        {tab === "chart" && (
          <div className="editor__chart">
            <div className="field">
              <label htmlFor={`${id}-chart`}>Chord chart</label>
              <textarea
                id={`${id}-chart`}
                className="editor__tex"
                value={values.chartSource}
                onChange={(e) => set("chartSource", e.target.value)}
                onPaste={pasteChart}
                placeholder={
                  "{title: Song}\n{key: G}\n[G]Words under [C]chords"
                }
                rows={16}
                spellCheck={false}
              />
              <p className="editor__hint">
                Paste chords over words, or type ChordPro. Pasted charts are
                converted to ChordPro.
              </p>
              <label htmlFor={`${id}-capo`}>Capo</label>
              <select
                id={`${id}-capo`}
                value={values.chartCapo}
                onChange={(e) => set("chartCapo", e.target.value)}
              >
                <option value="">As the chart says</option>
                <option value="0">No capo</option>
                {CAPO_FRETS.map((fret) => (
                  <option key={fret} value={String(fret)}>
                    Fret {fret}
                  </option>
                ))}
              </select>
              <label htmlFor={`${id}-length`}>Song length</label>
              <input
                id={`${id}-length`}
                className="editor__length"
                inputMode="numeric"
                value={values.chartLength}
                onChange={(e) => set("chartLength", e.target.value)}
                placeholder="3:30"
                aria-invalid={lengthInvalid}
                aria-describedby={`${id}-length-hint`}
              />
              <p
                className={lengthInvalid ? "field__error" : "editor__hint"}
                id={`${id}-length-hint`}
              >
                {lengthInvalid
                  ? "Type the length as minutes and seconds, like 3:30."
                  : "Sets the autoscroll speed. A {duration} in the chart wins; with neither, 3:30."}
              </p>
            </div>
            {values.chartSource.trim() === "" ? (
              <p className="editor__hint">Paste a chart to see it here.</p>
            ) : (
              <ChartView
                source={values.chartSource}
                label="Chart preview"
                play={{
                  capo:
                    values.chartCapo === ""
                      ? undefined
                      : Number(values.chartCapo),
                }}
              />
            )}
          </div>
        )}
      </div>

      <div className="editor__actions">
        {onRemove !== undefined && (
          <button
            type="button"
            className="key key--quiet editor__remove"
            onClick={onRemove}
          >
            Remove
          </button>
        )}
        <button type="button" className="key" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="key key--primary" disabled={saving}>
          Save
        </button>
      </div>
    </form>
  );
}
