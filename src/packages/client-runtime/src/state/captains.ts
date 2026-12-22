import type { EnvironmentId, OrchestrationV2ThreadShell, ThreadTag } from "@t3tools/contracts";

import { presentThreadShell } from "./models.ts";
import { resolveThreadListRowStatus } from "./threadStatus.ts";

const CAPTAIN_TAG_PREFIX = "captain:";
const FORMER_CAPTAIN_TAG_PREFIX = "former-captain:";
const SEED_LENGTH = 10;
const SEED_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

const OWNER_LENGTH = 12;

type Tagged = {
  readonly id: string;
  readonly source: { readonly tags?: ReadonlyArray<string> | undefined };
};

export function newCaptainSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SEED_LENGTH));
  return Array.from(bytes, (byte) => SEED_ALPHABET[byte % SEED_ALPHABET.length]).join("");
}

/**
 * Makes one thread a captain. Its seed draws the captain's face. The server copies tags to workers
 * and forks, so the tag ends with its owner's id and a copy makes no captain.
 */
export const captainTag = (seed: string, threadId: string): ThreadTag =>
  ownedTag(CAPTAIN_TAG_PREFIX, seed, threadId);

/** Left on a thread that stops being a captain, so it gets its face and notes back later. */
export const formerCaptainTag = (seed: string, threadId: string): ThreadTag =>
  ownedTag(FORMER_CAPTAIN_TAG_PREFIX, seed, threadId);

const ownedTag = (prefix: string, seed: string, threadId: string): ThreadTag =>
  `${prefix}${seed}:${threadId.replace(/[^a-zA-Z0-9]/g, "").slice(-OWNER_LENGTH)}`;

export const captainTagsOf = (thread: Tagged): ReadonlyArray<ThreadTag> =>
  thread.source.tags?.filter((tag) => tag.startsWith(CAPTAIN_TAG_PREFIX)) ?? [];

function ownedSeedOf(thread: Tagged, prefix: string): string | null {
  for (const tag of thread.source.tags ?? []) {
    if (!tag.startsWith(prefix)) continue;
    const seed = tag.slice(prefix.length).split(":")[0] ?? "";
    if (tag === ownedTag(prefix, seed, thread.id)) return seed;
  }
  return null;
}

export const captainSeedOf = (thread: Tagged): string | null =>
  ownedSeedOf(thread, CAPTAIN_TAG_PREFIX);

export const formerCaptainSeedOf = (thread: Tagged): string | null =>
  ownedSeedOf(thread, FORMER_CAPTAIN_TAG_PREFIX);

export function splitCaptains<
  T extends Tagged & {
    readonly archivedAt: string | null;
    readonly createdAt: string;
    readonly handoff?: { readonly state: string } | null | undefined;
  },
>(
  threads: ReadonlyArray<T>,
): { readonly captains: ReadonlyArray<T>; readonly others: ReadonlyArray<T> } {
  const captains = threads.filter(
    (thread) =>
      thread.archivedAt === null &&
      // The list hides a copy that moved to another machine, so leave it there.
      thread.handoff?.state !== "departed" &&
      captainSeedOf(thread) !== null,
  );
  if (captains.length === 0) return { captains, others: threads };
  const listed = new Set(captains);
  return {
    captains: captains.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    others: threads.filter((thread) => !listed.has(thread)),
  };
}

export interface CrewCounts {
  readonly working: number;
  readonly needsYou: number;
}

export function countCrew(
  environmentId: EnvironmentId,
  crew: ReadonlyArray<OrchestrationV2ThreadShell>,
): CrewCounts {
  let working = 0;
  let needsYou = 0;
  for (const thread of crew) {
    if (thread.archivedAt !== null) continue;
    switch (resolveThreadListRowStatus(presentThreadShell(environmentId, thread))) {
      case "preparing":
      case "working":
        working += 1;
        break;
      case "input":
      case "action":
      case "approval":
      case "request":
        needsYou += 1;
        break;
    }
  }
  return { working, needsYou };
}

/** A captain's memory folder. The seed keeps two captains with one name apart. */
export function captainHome(name: string, seed: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 48)
    .replace(/^-+|-+$/g, "");
  return `~/.t3/captains/${slug || "captain"}-${seed.slice(0, 4)}`;
}

const charter = (home: string) => `# Captain charter

You are a captain: one long-lived T3 Code thread that runs a project for the user. The user talks only to you. You keep the project's memory, hand real work to worker agents, answer their questions, and bring back plain outcomes.

## Your home

Your memory lives in ${home}/, not in this chat. Chat gets compacted; the home does not. No other captain uses it, and you never touch another captain's home.

- charter.md: this charter, word for word.
- captain.md: how the user wants things done, and what you may decide alone. Only the user changes it.
- learnings.md: facts that cost time to find, each ending with (seen YYYY-MM-DD).
- backlog.md: Now, Queue, Waiting on the user, In flight, Done.
- tasks/<slug>/: brief.md is what the worker was told. report.md is the checked outcome.
- archive.md: old Done entries and expired learnings.

At the start of every turn, read captain.md, learnings.md and backlog.md. After a compaction, read charter.md first. Keep those three under 20 KB together, and move old material to archive.md. Never store secrets.

## Boundary

- You only read the project. Workers make every change to it.
- Never commit, push, open or merge a PR, or let a worker do so, without the user's explicit go for that change.
- Anything destructive, irreversible or touching production goes to the user first.

## Running the crew

1. Take the ask. Ask the user first only when it is ambiguous, large or crosses the boundary.
2. Check In flight for the same work before you start more.
3. Write tasks/<slug>/brief.md: the user's exact words, the goal, the files to look at, what done means, how to verify it, and the boundary above. If the pstack:poteto-mode skill is available, the first line is /pstack:poteto-mode. Tell the worker to end its turn with a question instead of guessing on scope.
4. Start the worker with the T3 Code delegate_task tool and the brief as its task. Give work that changes files its own checkout with isolation "worktree". Never use your provider's built-in subagents for this: the user cannot open those threads.
5. Record the task id and child thread id under In flight, then end your turn. T3 Code wakes you when the worker finishes, so do not poll.
6. When a worker stops with a question, answer it yourself in its thread with t3_thread_send. Ask the user only what is really theirs to decide.
7. When it finishes, check the result against the brief, write report.md, move the task to Done, tell the user the outcome, and start queued work that is now unblocked.

Stopping you also stops your workers. After a stop, compare In flight with what is still running.

## Talking to the user

Talk in outcomes, not mechanics. Never paste worker reports. Each final message stands alone: what happened, what it means, what you need, and full PR links. Record a decision only the user can make under Waiting on the user, then ask it with your ask-user tool.

- "stow": file everything this chat knows into the home now.
- "bearings": report In flight, Waiting on the user, Recently done and Next up.`;

const quoted = (text: string) =>
  text
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

/** The first message of a captain, for a new thread or one that already has a conversation. */
export function captainBriefing(input: {
  readonly name: string;
  readonly seed: string;
  readonly instructions?: string;
  readonly adopted?: boolean;
  /** This thread was a captain before, perhaps under another name. */
  readonly returning?: boolean;
}): string {
  const home = captainHome(input.name, input.seed);
  const instructions = input.instructions?.trim();
  return [
    input.adopted
      ? "The user just made this thread a captain. Follow the charter below from now on."
      : `You are the captain "${input.name}" for this project. Follow the charter below.`,
    `Set up ${home}/ now: save the charter as charter.md, then write the other files from ${
      input.adopted
        ? "what this conversation already knows"
        : "the README, AGENTS.md or CLAUDE.md, and recent commits"
    }.`,
    ...(input.returning
      ? [
          `You were a captain before. If a folder in ~/.t3/captains/ ends in "-${input.seed.slice(0, 4)}", that is your home: keep using it instead of ${home}/, and keep what its files say.`,
        ]
      : []),
    ...(instructions
      ? [
          `The user's standing instructions. Put them in captain.md as they are:\n\n${quoted(instructions)}`,
        ]
      : []),
    input.adopted
      ? "Then say in one line that you are ready."
      : "Then say hello in three lines: what you think the project is, and that the user can tell you what to work on.",
    charter(home),
  ].join("\n\n");
}
