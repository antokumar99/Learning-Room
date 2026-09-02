"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { MAX_ANSWER_LENGTH, MAX_BATCH, type SyncRequest } from "./api/sync";
import { EMPTY_PROGRESS, isEmpty, mergeProgress, progressSchema, type Progress } from "./progress";

/**
 * Progress is always written to this browser first, then uploaded if someone is signed in.
 * Guests and each account have separate storage, so students sharing a computer do not mix.
 */
const KEY = "cse-learning-room/progress";
const OWNER_KEY = `${KEY}/owner`;
const RETRY_MS = 30_000;

const accountSchema = z.object({
  progress: progressSchema,
  /** Attempts the server has not confirmed yet. */
  pending: z.array(z.string()),
  stagesPending: z.boolean(),
  /** The student chose not to add this browser's guest progress. */
  guestDeclined: z.boolean(),
});
type Doc = z.infer<typeof accountSchema>;

const EMPTY_DOC: Doc = { progress: EMPTY_PROGRESS, pending: [], stagesPending: false, guestDeclined: false };

/** `offline`: uploads are failing and will be retried. `blocked`: this browser cannot store anything. */
export type SaveState = "ok" | "offline" | "blocked";

const keyFor = (owner: string | null) => (owner ? `${KEY}/account/${owner}` : KEY);

let owner: string | null | undefined;
let doc = EMPTY_DOC;
/** The stored text `doc` came from, to notice changes made by other tabs. */
let docRaw: string | null | undefined;
let blocked = false;
let uploadsFailing = false;
let running: Promise<boolean> | undefined;
let syncAgain = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function read(key: string): string | null {
  if (blocked) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    blocked = true;
    return null;
  }
}

function write(key: string, value: string | null): boolean {
  if (blocked) return false;
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    blocked = true;
    return false;
  }
}

function decode(key: string, raw: string, isAccount: boolean): Doc {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Handled below, together with data of the wrong shape.
  }
  if (isAccount) {
    const result = accountSchema.safeParse(parsed);
    if (result.success) return result.data;
  } else {
    const result = progressSchema.safeParse(parsed);
    if (result.success) return { ...EMPTY_DOC, progress: result.data };
  }
  // Keep unreadable data aside rather than overwriting it on the next save.
  write(`${key}/unreadable`, raw);
  return EMPTY_DOC;
}

function currentOwner(): string | null {
  // Until the session is confirmed, assume the last known student is still signed in.
  if (owner === undefined) owner = read(OWNER_KEY);
  return owner;
}

function load(): Doc {
  const key = keyFor(currentOwner());
  if (blocked) return doc;
  const raw = read(key);
  if (blocked || raw === docRaw) return doc;
  docRaw = raw;
  doc = raw === null ? EMPTY_DOC : decode(key, raw, owner !== null);
  return doc;
}

function save(next: Doc) {
  const isAccount = currentOwner() !== null;
  const raw = JSON.stringify(isAccount ? next : next.progress);
  doc = next;
  if (write(keyFor(currentOwner()), raw)) docRaw = raw;
  notify();
}

function guestProgress(): Progress {
  const raw = read(KEY);
  return raw === null ? EMPTY_PROGRESS : decode(KEY, raw, false).progress;
}

const hasPending = (d: Doc) => d.pending.length > 0 || d.stagesPending;
const sameStages = (a: Pick<Progress, "read" | "explored">, b: Pick<Progress, "read" | "explored">) =>
  (["read", "explored"] as const).every((s) => Object.keys(a[s]).every((k) => k in b[s]));

/** One upload or download. Returns whether it worked. */
async function exchange(account: string): Promise<boolean> {
  const before = load();
  const sentIds = new Set(before.pending.slice(0, MAX_BATCH));
  const { read: readStages, explored } = before.progress;
  const body: SyncRequest = {
    read: readStages,
    explored,
    attempts: before.progress.attempts
      .filter((a) => sentIds.has(a.id))
      .map(({ id, questionId, submitted, hintsUsed, at }) => ({
        id,
        questionId,
        submitted: submitted.slice(0, MAX_ANSWER_LENGTH),
        hintsUsed,
        at,
      })),
  };
  let server: Progress;
  try {
    const response = await fetch(
      "/api/progress",
      hasPending(before)
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
        : undefined,
    );
    if (!response.ok) return currentOwner() !== account;
    server = progressSchema.parse(await response.json());
  } catch {
    return currentOwner() !== account;
  }
  if (currentOwner() !== account) return true; // Signed out or switched while waiting.

  // Read again: the student may have answered more questions in the meantime.
  const now = load();
  const pending = now.pending.filter((id) => !sentIds.has(id));
  const unsent = new Set(pending);
  const stagesPending = !sameStages(now.progress, body);
  save({
    ...now,
    pending,
    stagesPending,
    progress: mergeProgress(server, {
      ...EMPTY_PROGRESS,
      ...(stagesPending ? { read: now.progress.read, explored: now.progress.explored } : {}),
      attempts: now.progress.attempts.filter((a) => unsent.has(a.id)),
    }),
  });
  return true;
}

/** Upload anything waiting and fetch what other devices have saved. Resolves true when nothing is left to upload. */
function sync(): Promise<boolean> {
  syncAgain = true;
  running ??= runSync().finally(() => {
    running = undefined;
  });
  return running;
}

async function runSync(): Promise<boolean> {
  clearTimeout(retryTimer);
  let ok = true;
  // Loops when more was requested meanwhile, including after a different student signs in.
  while (ok && (syncAgain || hasPending(load()))) {
    syncAgain = false;
    const account = currentOwner();
    if (!account) return true;
    ok = await exchange(account);
  }
  if (uploadsFailing === ok) {
    uploadsFailing = !ok;
    notify();
  }
  if (!ok) retryTimer = setTimeout(() => void sync(), RETRY_MS);
  return ok;
}

export const progressStore = {
  get: () => load().progress,

  update(change: (progress: Progress) => Progress) {
    const before = load();
    const progress = change(before.progress);
    if (progress === before.progress) return;
    if (!currentOwner()) return save({ ...before, progress });
    const known = new Set(before.progress.attempts.map((a) => a.id));
    save({
      ...before,
      progress,
      pending: [...before.pending, ...progress.attempts.filter((a) => !known.has(a.id)).map((a) => a.id)],
      stagesPending: before.stagesPending || !sameStages(progress, before.progress),
    });
    void sync();
  },

  subscribe(listener: () => void) {
    const onStorage = () => {
      owner = undefined; // Another tab may have signed in or out.
      listener();
    };
    listeners.add(listener);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },

  /** Call once the server has confirmed who is signed in. */
  setOwner(next: string | null) {
    if (next !== currentOwner()) {
      owner = next;
      write(OWNER_KEY, next);
      doc = EMPTY_DOC;
      docRaw = undefined;
      uploadsFailing = false;
      clearTimeout(retryTimer);
      notify();
    }
    void sync();
  },

  sync,

  pendingCount: () => load().pending.length + (load().stagesPending ? 1 : 0),

  /** Remove the signed-in student's copy from this browser. Call after signing out. */
  forgetAccount() {
    const key = keyFor(currentOwner());
    this.setOwner(null);
    if (key !== KEY) write(key, null);
  },

  importGuest() {
    const guest = guestProgress();
    const mine = load();
    const known = new Set(mine.progress.attempts.map((a) => a.id));
    save({
      ...mine,
      progress: mergeProgress(mine.progress, guest),
      pending: [...mine.pending, ...guest.attempts.filter((a) => !known.has(a.id)).map((a) => a.id)],
      stagesPending: true,
    });
    if (!blocked) write(KEY, null);
    notify();
    void sync();
  },

  declineGuest: () => save({ ...load(), guestDeclined: true }),
};

const canImportGuest = () => currentOwner() !== null && !load().guestDeclined && !isEmpty(guestProgress());
const saveState = (): SaveState => (blocked ? "blocked" : uploadsFailing ? "offline" : "ok");

const { subscribe } = progressStore;
export const useProgress = () => useSyncExternalStore(subscribe, progressStore.get, () => EMPTY_PROGRESS);
export const useOwner = () => useSyncExternalStore(subscribe, currentOwner, () => null);
export const useSaveState = () => useSyncExternalStore(subscribe, saveState, () => "ok" as const);
export const useCanImportGuest = () => useSyncExternalStore(subscribe, canImportGuest, () => false);

const never = () => () => {};
/** False while rendering on the server and during hydration, when saved progress is not known yet. */
export const useIsClient = () => useSyncExternalStore(never, () => true, () => false);
