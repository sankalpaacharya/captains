import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { captainSeedOf, countCrew } from "@t3tools/client-runtime/state/captains";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ContextMenuSource, ScopedThreadRef } from "@t3tools/contracts";
import { part, plural, T, useGT } from "gt-react";
import { PlusIcon } from "lucide-react";
import { lazy, type ReactNode, Suspense } from "react";

import { contextMenuSourceOf } from "~/contextMenuSource";
import { attachSidebarTree } from "~/lib/sidebarTree";
import { cn } from "~/lib/utils";
import { useDescendantSubagentShells } from "../../state/entities";
import { textDirection } from "../../textDirection";
import { resolveThreadLastVisitedAt } from "../Sidebar.logic";
import { useUiStateStore } from "../../uiStateStore";
import {
  JumpHintBadge,
  resolveSidebarThreadStatus,
  TopStatusIcon,
} from "../sidebar/SidebarThreadRow";
import { SidebarHeaderIconButton } from "../sidebar/SidebarThreadHeader";
import { CollapsibleSectionHeader } from "../ui/collapsible-section-header";
import { SidebarMenuButton } from "../ui/sidebar";

const CaptainFace = lazy(() => import("./CaptainFace"));

function CaptainRow(props: {
  thread: EnvironmentThreadShell;
  isActive: boolean;
  revealRef: ((row: HTMLElement | null, rowKey: string) => (() => void) | undefined) | undefined;
  jumpLabel: string | null;
  renameInput: ReactNode;
  onOpen: (ref: ScopedThreadRef) => void;
  onContextMenu: (
    ref: ScopedThreadRef,
    position: { x: number; y: number },
    source: ContextMenuSource,
  ) => void;
}) {
  const gt = useGT();
  const { thread, revealRef } = props;
  const ref = scopeThreadRef(thread.environmentId, thread.id);
  const key = scopedThreadKey(ref);
  const crew = useDescendantSubagentShells(ref);
  const localLastVisitedAt = useUiStateStore((state) => state.threadLastVisitedAtById[key]);
  const { topStatus } = resolveSidebarThreadStatus(
    thread,
    resolveThreadLastVisitedAt(thread.lastVisitedAt, localLastVisitedAt),
    null,
    gt,
  );
  const { working, needsYou } = countCrew(thread.environmentId, crew);
  const crewLabels = [
    ...(needsYou > 0
      ? [
          gt`${plural(
            { count: needsYou },
            {
              one: part`${{ count: needsYou }} worker needs you`,
              other: part`${{ count: needsYou }} workers need you`,
            },
          )}`,
        ]
      : []),
    ...(working > 0
      ? [
          gt`${plural(
            { count: working },
            {
              one: part`${{ count: working }} worker running`,
              other: part`${{ count: working }} workers running`,
            },
          )}`,
        ]
      : []),
  ];
  const summary = crewLabels.length > 0 ? crewLabels.join(" · ") : (topStatus?.label ?? gt`Idle`);
  const face = (
    <Suspense fallback={<span className="size-8 shrink-0 rounded-lg bg-muted" />}>
      <CaptainFace seed={captainSeedOf(thread) ?? thread.id} className="size-8" />
    </Suspense>
  );

  if (props.renameInput !== null) {
    return (
      <li className="flex h-12 list-none items-center gap-2 px-2">
        {face}
        {props.renameInput}
      </li>
    );
  }
  return (
    <li ref={revealRef ? (row) => revealRef(row, key) : undefined} className="list-none">
      <SidebarMenuButton
        type="button"
        size="lg"
        isActive={props.isActive}
        aria-current={props.isActive ? "page" : undefined}
        data-sidebar-row={`captain:${key}`}
        data-testid="sidebar-captain-row"
        onClick={() => props.onOpen(ref)}
        onContextMenu={(event) => {
          event.preventDefault();
          props.onContextMenu(
            ref,
            { x: event.clientX, y: event.clientY },
            contextMenuSourceOf(event),
          );
        }}
      >
        {face}
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className="truncate font-medium text-sidebar-foreground"
            dir={textDirection(thread.title)}
          >
            {thread.title}
          </span>
          <span
            className={cn(
              "truncate text-xs font-normal",
              needsYou > 0 ? "text-warning-foreground" : "text-sidebar-muted-foreground",
            )}
          >
            {summary}
          </span>
        </span>
        {props.jumpLabel !== null ? (
          <JumpHintBadge label={props.jumpLabel} />
        ) : topStatus ? (
          <span className={topStatus.className}>
            <TopStatusIcon icon={topStatus.icon} />
            <span className="sr-only">{topStatus.label}</span>
          </span>
        ) : null}
      </SidebarMenuButton>
    </li>
  );
}

export function SidebarCaptains(props: {
  count: number;
  /** The rows to draw: every captain, or only the open one while the section is collapsed. */
  shown: readonly EnvironmentThreadShell[];
  expanded: boolean;
  onToggle: () => void;
  revealRef: Parameters<typeof CaptainRow>[0]["revealRef"];
  /** Null while jump hints are hidden. */
  jumpLabelByKey: ReadonlyMap<string, string> | null;
  activeThreadKey: string | null;
  renamingThreadKey: string | null;
  renameInput: ReactNode;
  /** Null while no project can have a captain. */
  onNew: (() => void) | null;
  onOpen: (ref: ScopedThreadRef) => void;
  onContextMenu: Parameters<typeof CaptainRow>[0]["onContextMenu"];
}) {
  const gt = useGT();
  const { shown, onNew } = props;
  return (
    <section aria-label={gt`Captains`} className="mb-2 flex flex-col">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <CollapsibleSectionHeader
            expanded={props.expanded}
            onClick={props.onToggle}
            accessory={
              props.count > 0 ? (
                <span className="font-normal tabular-nums">{props.count}</span>
              ) : undefined
            }
          >
            <T>Captains</T>
          </CollapsibleSectionHeader>
        </div>
        <SidebarHeaderIconButton
          label={gt`New captain`}
          disabled={onNew === null}
          onClick={() => onNew?.()}
        >
          <PlusIcon />
        </SidebarHeaderIconButton>
      </div>
      {shown.length > 0 ? (
        <ul ref={attachSidebarTree} role="presentation" className="flex flex-col gap-px">
          {shown.map((thread) => {
            const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
            return (
              <CaptainRow
                key={key}
                thread={thread}
                isActive={props.activeThreadKey === key}
                revealRef={props.activeThreadKey === key ? props.revealRef : undefined}
                jumpLabel={props.jumpLabelByKey?.get(key) ?? null}
                renameInput={props.renamingThreadKey === key ? props.renameInput : null}
                onOpen={props.onOpen}
                onContextMenu={props.onContextMenu}
              />
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
