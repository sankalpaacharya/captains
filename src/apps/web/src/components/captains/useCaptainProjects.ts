import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts";

import { useProjects } from "../../state/entities";
import { useConnectedEnvironmentIds } from "../../state/environments";
import { useEnvironmentsWithScope } from "../../state/session";

/** The projects this client can start a captain in now. */
export function useCaptainProjects(): ReadonlyArray<EnvironmentProject> {
  const projects = useProjects();
  const operable = useEnvironmentsWithScope(
    useConnectedEnvironmentIds().map((environmentId) => ({ environmentId })),
    AuthOrchestrationOperateScope,
  );
  return projects.filter(
    (project) =>
      project.archivedAt == null && !project.isScratch && operable.has(project.environmentId),
  );
}
