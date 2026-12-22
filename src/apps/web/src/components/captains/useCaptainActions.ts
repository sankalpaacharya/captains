import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  captainBriefing,
  captainTag,
  captainSeedOf,
  captainTagsOf,
  formerCaptainSeedOf,
  formerCaptainTag,
  newCaptainSeed,
} from "@t3tools/client-runtime/state/captains";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  type AtomCommandResult,
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { DEFAULT_SERVER_SETTINGS, type ScopedThreadRef } from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { resolveNewThreadModelSelection } from "@t3tools/shared/usageLimits";
import { useGT, useMessages } from "gt-react";

import { newMessageId, newThreadId } from "~/lib/utils";
import { useComposerDraftStore } from "../../composerDraftStore";
import { resolveProjectDefaultProviderModelSelection } from "../../providerInstances";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { environmentServerConfigsAtom } from "../../state/server";
import { threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { toastManager } from "../ui/toast";

/** The model and permissions a new thread in this project would start with. */
function newThreadDefaults(project: EnvironmentProject) {
  const config = appAtomRegistry.get(environmentServerConfigsAtom).get(project.environmentId);
  const serverSettings = config?.settings ?? DEFAULT_SERVER_SETTINGS;
  const providers = config?.providers ?? [];
  const { settings } = resolveProjectSettings(serverSettings, project.id, project);
  const drafts = useComposerDraftStore.getState();
  const sticky = drafts.stickyActiveProvider
    ? drafts.stickyModelSelectionByProvider[drafts.stickyActiveProvider]
    : undefined;
  const usableSticky = providers.some(
    (provider) => provider.enabled && provider.instanceId === sticky?.instanceId,
  )
    ? sticky
    : undefined;
  const { selection } = resolveNewThreadModelSelection({
    defaultSelection:
      settings.defaultModelSelection ??
      usableSticky ??
      resolveProjectDefaultProviderModelSelection(providers, serverSettings, project.id),
    fallbackSelection: serverSettings.fallbackModelSelection ?? null,
    providers,
    settings: serverSettings,
    projectId: project.id,
    now: Date.now(),
  });
  return { modelSelection: selection, runtimeMode: settings.defaultRuntimeMode };
}

export function useCaptainActions() {
  const gt = useGT();
  const m = useMessages();
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });
  const setTag = useOrchestrationCommand(threadEnvironment.setTag, { reportFailure: false });
  const setAutoSettle = useOrchestrationCommand(threadEnvironment.setAutoSettle, {
    reportFailure: false,
  });

  const succeeded = (
    result: AtomCommandResult<unknown, unknown>,
    title: string,
    retry?: () => void,
  ): boolean => {
    if (result._tag === "Success") return true;
    if (!isAtomCommandInterrupted(result)) {
      toastManager.add({
        type: "error",
        title,
        description:
          thrownErrorMessage(squashAtomCommandFailure(result), m) ??
          gt`Check the connection and try again.`,
        ...(retry ? { actionProps: { children: gt`Retry`, onClick: retry } } : {}),
      });
    }
    return false;
  };

  const enlist = async (
    ref: ScopedThreadRef,
    seed: string,
    retry?: () => void,
  ): Promise<boolean> => {
    const tagged = await setTag({
      environmentId: ref.environmentId,
      input: { threadId: ref.threadId, tag: captainTag(seed, ref.threadId), tagged: true },
    });
    if (!succeeded(tagged, gt`Could not make this thread a captain`, retry)) return false;
    // A settled thread can leave the loaded list, and its captain would leave the sidebar with it.
    const kept = await setAutoSettle({
      environmentId: ref.environmentId,
      input: { threadId: ref.threadId, enabled: false },
    });
    succeeded(kept, gt`The captain can still settle on its own`);
    return true;
  };

  return {
    /** Resolves to the new thread, or null when it did not start. */
    createCaptain: async (input: {
      readonly project: EnvironmentProject;
      readonly name: string;
      readonly seed: string;
      readonly instructions: string;
    }): Promise<ScopedThreadRef | null> => {
      const { environmentId, projectId } = scopeProjectRef(
        input.project.environmentId,
        input.project.id,
      );
      const { modelSelection, runtimeMode } = newThreadDefaults(input.project);
      if (modelSelection === null) {
        toastManager.add({
          type: "error",
          title: gt`No model is available for this project`,
          description: gt`Set up a provider in Settings, then try again.`,
        });
        return null;
      }
      const threadId = newThreadId();
      const createdAt = new Date().toISOString();
      const started = await startTurn({
        environmentId,
        input: {
          threadId,
          message: {
            messageId: newMessageId(),
            role: "user",
            text: captainBriefing(input),
            attachments: [],
          },
          modelSelection,
          runtimeMode,
          interactionMode: "default",
          bootstrap: {
            createThread: {
              projectId,
              title: input.name,
              modelSelection,
              runtimeMode,
              interactionMode: "default",
              branch: null,
              worktreePath: null,
              createdAt,
            },
          },
          createdAt,
        },
      });
      if (!succeeded(started, gt`Could not start the captain`)) return null;
      const ref = scopeThreadRef(environmentId, threadId);
      // Its notes folder is already named after this seed, so a retry has to keep it.
      const enlistNew = async (): Promise<void> => {
        await enlist(ref, input.seed, () => void enlistNew());
      };
      await enlistNew();
      return ref;
    },
    makeCaptain: async (thread: EnvironmentThreadShell) => {
      const formerSeed = formerCaptainSeedOf(thread);
      const seed = formerSeed ?? newCaptainSeed();
      const ref = scopeThreadRef(thread.environmentId, thread.id);
      if (!(await enlist(ref, seed))) return;
      const briefed = await startTurn({
        environmentId: thread.environmentId,
        input: {
          threadId: thread.id,
          message: {
            messageId: newMessageId(),
            role: "user",
            text: captainBriefing({
              name: thread.title,
              seed,
              adopted: true,
              returning: formerSeed !== null,
            }),
            attachments: [],
          },
          runtimeMode: thread.runtimeMode,
          interactionMode: thread.interactionMode,
          dispatchMode: "queue",
        },
      });
      succeeded(briefed, gt`The captain did not get its charter`);
    },
    removeCaptain: async (thread: EnvironmentThreadShell) => {
      const { environmentId, id: threadId } = thread;
      const seed = captainSeedOf(thread);
      if (seed !== null) {
        const tag = formerCaptainTag(seed, threadId);
        const kept = await setTag({ environmentId, input: { threadId, tag, tagged: true } });
        if (!succeeded(kept, gt`Could not remove the captain`)) return;
      }
      for (const tag of captainTagsOf(thread)) {
        const removed = await setTag({ environmentId, input: { threadId, tag, tagged: false } });
        if (!succeeded(removed, gt`Could not remove the captain`)) return;
      }
      const settles = await setAutoSettle({ environmentId, input: { threadId, enabled: true } });
      succeeded(settles, gt`Failed to update auto-settle`);
    },
  };
}
