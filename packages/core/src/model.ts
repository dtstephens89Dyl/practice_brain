/**
 * Data model for Practice Brain (docs/architecture.md, "Data model").
 *
 * Every record is server-ready: a UUID `id`, `createdAt` and `updatedAt` as
 * ISO 8601 UTC strings, and soft deletes through `deletedAt`. The three tables
 * (items, sessions, sessionEntries) map one to one onto Postgres later.
 */

export type UUID = string;
/** ISO 8601 UTC timestamp, e.g. "2026-11-30T09:15:00.000Z". */
export type ISODate = string;

export type ItemType = "scale" | "song" | "lick" | "exercise";
export type ItemStatus = "known" | "learning";
/** Major or minor key centre; songs only (LIB-7). */
export type Tonality = "major" | "minor";

export const ITEM_TYPES: readonly ItemType[] = [
  "scale",
  "song",
  "lick",
  "exercise",
];
export const ITEM_STATUSES: readonly ItemStatus[] = ["known", "learning"];

/** Fields every stored record carries. */
export interface RecordMeta {
  id: UUID;
  createdAt: ISODate;
  updatedAt: ISODate;
  deletedAt?: ISODate;
}

export type ScoreFormat =
  | "gp"
  | "gpx"
  | "gp3"
  | "gp4"
  | "gp5"
  | "musicxml"
  | "mxl";
/** What a stored score file holds: a format alphaTab reads, or a PDF (NOT-10). */
export type ScoreFileFormat = ScoreFormat | "pdf";

export type ScoreRef =
  | { kind: "alphatex"; source: string }
  | {
      kind: "file";
      fileId: UUID;
      fileName: string;
      format: ScoreFormat;
      /** Which track of a multi-track file to show (0-based); first track when absent. */
      track?: number;
    }
  /** NOT-10: a PDF, shown page by page as images. No playback, cursor or transposition. */
  | { kind: "pdf"; fileId: UUID; fileName: string }
  | {
      kind: "generated-scale";
      scale: string;
      key: string;
      position: number;
      /** CAGED (positions 1–5) when absent; '3nps' for three notes per string (1–7). */
      system?: "caged" | "3nps";
    };

/** A song's chord chart (CHD-1): ChordPro text, kept beside any score. */
export interface ItemChart {
  /** ChordPro; pasted chords over words is converted before it is stored. */
  source: string;
  /** Capo fret for this song (CHD-3); 0 = none. Unset: the chart's own `{capo}`. */
  capo?: number;
  /** CHD-4: the voicing chosen for each chord's diagram, by chord name; unset = the first. */
  voicings?: Record<string, number>;
  /** CHD-5: autoscroll speed in percent (50–200); unset = 100, ends with the song. */
  scrollSpeed?: number;
  /** CHD-5: the song's length as typed in the editor; the chart's `{duration}` wins. */
  durationSeconds?: number;
}

/** A problem spot's bars (NOT-6), 1-based and inclusive. */
export interface SpotBars {
  start: number;
  end: number;
}

export interface Item extends RecordMeta {
  name: string;
  type: ItemType;
  status: ItemStatus;
  /** Keys this item is practised in, e.g. ["A", "D", "G"]; may be empty. */
  keys: string[];
  /** Key for the next session; one of `keys` when `keys` is non-empty. */
  currentKey?: string;
  /** Songs only: major or minor. Required when a song is saved from the editor. */
  tonality?: Tonality;
  /** Current working bpm, 20–400. */
  tempo?: number;
  /** Goal bpm; expected for Learning items. */
  targetTempo?: number;
  /** One style, e.g. "Blues"; first letter capitalised (LIB-9). */
  genre?: string;
  /** Technique tags, e.g. ["alt picking"]. */
  tags: string[];
  /** One specific target for the item, at most 80 characters (SES-9). */
  focus?: string;
  /** Latest pencil note, at most 60 characters. */
  lastNote?: string;
  score?: ScoreRef;
  /** Songs only: a chord chart (CHD-1). */
  chart?: ItemChart;
  /** Move to the next key after each play (GEN-7). Unset means on for scales. */
  rotateKeys?: boolean;
  /** Hide the score in sessions until Peek (SES-11). Only set with a score. */
  fromMemory?: boolean;
  /** Days until it's due again after a play (GEN-8); unset = 7 Known, 2 Learning. */
  intervalDays?: number;
  /** When it's next due (GEN-8); unset = last played + interval, or now if never played. */
  dueAt?: ISODate;
  /** NOT-6: a problem spot's parent item, with `bars`. */
  parentId?: UUID;
  /** NOT-6: the bars of the parent's score this spot covers. */
  bars?: SpotBars;
  /** NOT-8: spots marked Known since this item was last logged; its next session says so once. */
  cleanSpots?: SpotBars[];
  /** Set when an entry is logged with any outcome except 'skipped'. */
  lastPlayedAt?: ISODate;
  /** When status last changed (for the Learning → Known KPI). */
  statusChangedAt?: ISODate;
}

/** Mix (GEN-9) has no Known / Learning split: it draws from the whole library. */
export type SessionMode = "just-play" | "practice" | "challenge" | "mix";
export type SessionStatus = "in-progress" | "completed" | "abandoned";
export type SessionLength = 15 | 30 | 45 | 60;

export const SESSION_MODES: readonly SessionMode[] = [
  "just-play",
  "practice",
  "challenge",
  "mix",
];
export const SESSION_LENGTHS: readonly SessionLength[] = [15, 30, 45, 60];

/** Setup's filter rows (GEN-10): genres, technique tags and keys. */
export interface SessionFilters {
  genres?: string[];
  /** Technique tags. */
  tags?: string[];
  keys?: string[];
}

export interface Session extends RecordMeta {
  mode: SessionMode;
  lengthMinutes: SessionLength;
  /** RNG seed used to build the list, so it is reproducible. */
  seed: number;
  status: SessionStatus;
  startedAt: ISODate;
  endedAt?: ISODate;
  /** The two-line wrap-up (SES-10): each answer at most 80 characters. */
  reflection?: { better?: string; next?: string };
  /** The filters the session was built with (GEN-10); unset = whole library. */
  filters?: SessionFilters;
}

export type Outcome = "nailed" | "done" | "struggled" | "skipped";

export interface SessionEntry extends RecordMeta {
  sessionId: UUID;
  itemId: UUID;
  /** 0-based order in the session. */
  position: number;
  plannedSeconds: number;
  /** Includes overtime. */
  actualSeconds?: number;
  /** Undefined until logged. */
  outcome?: Outcome;
  /** Key played. */
  key?: string;
  /** Item tempo when the entry began. */
  tempoStart?: number;
  /** Tempo after nudges. */
  tempoEnd?: number;
  /** Pencil note written during this entry. */
  note?: string;
  /** The item's focus when this entry was played (SES-9). */
  focus?: string;
  /** The Known warm-up that opens a session, planned at 70% tempo (GEN-6). */
  warmUp?: boolean;
  /** Marked in the pencil note sheet: playing it felt tense (GEN-6). */
  tension?: boolean;
  /** A from-memory item whose score was shown with Peek (SES-11). */
  peeked?: boolean;
}

/** Fields the repository owns: callers never set these directly. */
type Managed = keyof RecordMeta;

export type NewItem = Omit<Item, Managed>;
export type ItemPatch = Partial<NewItem>;

export type NewSession = Omit<Session, Managed>;
export type SessionPatch = Partial<NewSession>;

/** A score file's bytes, linked to an item. Stored apart from the item (later: Supabase Storage). */
export interface ScoreFile extends RecordMeta {
  itemId: UUID;
  fileName: string;
  format: ScoreFileFormat;
  /** The file's bytes. Emptied when the file is deleted. */
  data: Uint8Array;
}

export type NewScoreFile = Omit<ScoreFile, Managed>;

export type NewSessionEntry = Omit<SessionEntry, Managed>;
export type SessionEntryPatch = Partial<Omit<NewSessionEntry, "sessionId">>;
