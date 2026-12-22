import { scopedProjectKey, scopeProjectRef } from "@t3tools/client-runtime/environment";
import { newCaptainSeed } from "@t3tools/client-runtime/state/captains";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useRouter } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { RefreshCwIcon } from "lucide-react";
import { useState } from "react";

import { useEnvironmentIdentities } from "../../state/environments";
import { buildThreadRouteParams } from "../../threadRoutes";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { closeCaptainDialog, useCaptainDialogRequest } from "./captainDialogStore";
import CaptainFace from "./CaptainFace";
import { useCaptainActions } from "./useCaptainActions";
import { useCaptainProjects } from "./useCaptainProjects";

const projectKeyOf = (project: EnvironmentProject) =>
  scopedProjectKey(scopeProjectRef(project.environmentId, project.id));

export function CaptainDialog() {
  const gt = useGT();
  const router = useRouter();
  const projects = useCaptainProjects();
  const environments = useEnvironmentIdentities();
  const requested = useCaptainDialogRequest((state) => state.request?.project ?? null);
  const { createCaptain } = useCaptainActions();
  const [seed, setSeed] = useState(newCaptainSeed);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const wantedKey = pickedKey ?? (requested ? scopedProjectKey(requested) : null);
  const project =
    projects.find((candidate) => projectKeyOf(candidate) === wantedKey) ??
    (pickedKey === null ? projects[0] : undefined);
  const name = typedName ?? project?.title ?? "";

  const labelOf = (candidate: EnvironmentProject) => {
    const environment =
      environments.length > 1
        ? environments.find(({ environmentId }) => environmentId === candidate.environmentId)?.label
        : undefined;
    return environment ? `${candidate.title} · ${environment}` : candidate.title;
  };
  const submit = async () => {
    if (busy || project === undefined || name.trim() === "") return;
    setBusy(true);
    const ref = await createCaptain({ project, name: name.trim(), seed, instructions });
    setBusy(false);
    if (ref === null) return;
    closeCaptainDialog();
    void router.navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(ref) });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) closeCaptainDialog();
      }}
    >
      <DialogPopup className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              <T>New captain</T>
            </DialogTitle>
            <DialogDescription>
              <T>A long-lived thread that keeps notes for a project and hands work to subagents.</T>
            </DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <div className="flex flex-col gap-4">
              <div className="flex items-end gap-3">
                <CaptainFace seed={seed} className="size-14" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setSeed(newCaptainSeed())}
                >
                  <RefreshCwIcon />
                  <T>New face</T>
                </Button>
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                <T>Name</T>
                <Input
                  autoFocus
                  value={name}
                  maxLength={80}
                  disabled={busy}
                  onChange={(event) => setTypedName(event.target.value)}
                />
              </label>
              <div className="flex flex-col gap-1.5 text-sm font-medium">
                <T>Project</T>
                <Select
                  value={project ? projectKeyOf(project) : ""}
                  disabled={busy}
                  onValueChange={(value) => {
                    if (value !== null) setPickedKey(value);
                  }}
                >
                  <SelectTrigger aria-label={gt`Project`}>
                    <SelectValue>{project ? labelOf(project) : gt`Pick a project`}</SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {projects.map((candidate) => (
                      <SelectItem key={projectKeyOf(candidate)} value={projectKeyOf(candidate)}>
                        {labelOf(candidate)}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                <T>Instructions (optional)</T>
                <Textarea
                  value={instructions}
                  disabled={busy}
                  placeholder={gt`How you like things done, and what it may decide alone`}
                  onChange={(event) => setInstructions(event.target.value)}
                />
              </label>
            </div>
          </DialogPanel>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={closeCaptainDialog}>
              <T>Cancel</T>
            </Button>
            <Button type="submit" disabled={busy || project === undefined || name.trim() === ""}>
              {busy ? <T>Starting…</T> : <T>Create captain</T>}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
