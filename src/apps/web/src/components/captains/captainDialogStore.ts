import type { ScopedProjectRef } from "@t3tools/contracts";
import { create } from "zustand";

type Request = { readonly project: ScopedProjectRef | null };

export const useCaptainDialogRequest = create<{ request: Request | null }>(() => ({
  request: null,
}));

/** Opens the New captain dialog, on `project` when it can have one. */
export function openCaptainDialog(project: ScopedProjectRef | null) {
  useCaptainDialogRequest.setState({ request: { project } });
}

export function closeCaptainDialog() {
  useCaptainDialogRequest.setState({ request: null });
}
