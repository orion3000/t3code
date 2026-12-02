import { useAtomValue } from "@effect/atom-react";
import {
  connectionCatalogDisplayUrl,
  hasRelayRoute,
  type ConnectionCatalogEntry,
  type EnvironmentPresentation as BaseEnvironmentPresentation,
} from "@t3tools/client-runtime/connection";
import { Discovery } from "@t3tools/client-runtime/relay";
import type { EnvironmentId } from "@t3tools/contracts";
import * as Option from "effect/Option";
import { useState } from "react";

import { environmentCatalog } from "../connection/catalog";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { resolveEnvironmentDisplayLabel } from "../teamEnvironmentPreferences";
import { useUiStateStore } from "../uiStateStore";
import {
  environmentPresentations,
  environmentSummaries,
  useEnvironmentPresentation,
} from "./presentation";
import { primaryEnvironmentIdAtom } from "./primaryEnvironment";
import { relayEnvironmentDiscovery } from "./relay";
import { usePreparedConnection } from "./session";

export interface EnvironmentPresentation extends BaseEnvironmentPresentation {
  readonly environmentId: EnvironmentId;
  readonly label: string;
  readonly originalLabel?: string;
  readonly displayUrl: string | null;
  readonly relayManaged: boolean;
}

function collectCatalogCandidateUrls(entry: ConnectionCatalogEntry): string[] {
  const urls: string[] = [];
  const primaryDisplayUrl = connectionCatalogDisplayUrl(entry);
  if (primaryDisplayUrl) {
    urls.push(primaryDisplayUrl);
  }
  for (const route of entry.alternateRoutes ?? []) {
    if (Option.isSome(route.profile) && route.profile.value._tag === "BearerConnectionProfile") {
      urls.push(route.profile.value.httpBaseUrl);
    }
  }
  return urls;
}

function projectEnvironmentPresentation(
  environmentId: EnvironmentId,
  presentation: BaseEnvironmentPresentation,
  customDisplayNames: Readonly<Record<string, string>>,
  fleetLabelsByHost: Readonly<Record<string, string>>,
): EnvironmentPresentation {
  const displayUrl = connectionCatalogDisplayUrl(presentation.entry);
  const originalLabel = presentation.entry.target.label;
  const label = resolveEnvironmentDisplayLabel({
    environmentId,
    originalLabel,
    candidateUrls: collectCatalogCandidateUrls(presentation.entry),
    customDisplayNames,
    fleetLabelsByHost,
  });
  return {
    ...presentation,
    environmentId,
    label,
    originalLabel,
    displayUrl,
    relayManaged: hasRelayRoute(presentation.entry),
  };
}

export function useEnvironments() {
  const catalog = useAtomValue(environmentCatalog.catalogValueAtom);
  const networkStatus = useAtomValue(environmentCatalog.networkStatusValueAtom);
  const presentationById = useAtomValue(environmentPresentations.presentationsAtom);
  const customDisplayNames = useUiStateStore((state) => state.environmentDisplayNames);
  const fleetLabelsByHost = useUiStateStore((state) => state.fleetEnvironmentLabelsByHost);

  const environments = [...presentationById.entries()].map(([environmentId, presentation]) =>
    projectEnvironmentPresentation(
      environmentId,
      presentation,
      customDisplayNames,
      fleetLabelsByHost,
    ),
  );

  return {
    isReady: catalog.isReady,
    networkStatus,
    environments,
    presentationById,
  };
}

/** Provider statuses change on every push, so they live apart from the presentations. */
export function useEnvironmentProviders() {
  return useAtomValue(environmentPresentations.providersByEnvironmentAtom);
}

export function readEnvironmentProviders(environmentId: EnvironmentId) {
  return appAtomRegistry
    .get(environmentPresentations.providersByEnvironmentAtom)
    .get(environmentId);
}

export function usePrimaryEnvironmentId(): EnvironmentId | null {
  return useAtomValue(primaryEnvironmentIdAtom);
}

export function readPrimaryEnvironmentId(): EnvironmentId | null {
  return appAtomRegistry.get(primaryEnvironmentIdAtom);
}

/** The environment's state now, for handlers that should not re-render on every change. */
export function readEnvironment(environmentId: EnvironmentId): EnvironmentPresentation | null {
  const presentation = appAtomRegistry
    .get(environmentPresentations.presentationsAtom)
    .get(environmentId);
  if (!presentation) {
    return null;
  }
  const { environmentDisplayNames, fleetEnvironmentLabelsByHost } = useUiStateStore.getState();
  return projectEnvironmentPresentation(
    environmentId,
    presentation,
    environmentDisplayNames,
    fleetEnvironmentLabelsByHost,
  );
}

export function useEnvironment(
  environmentId: EnvironmentId | null,
): EnvironmentPresentation | null {
  const { presentation } = useEnvironmentPresentation(environmentId);
  const customDisplayNames = useUiStateStore((state) => state.environmentDisplayNames);
  const fleetLabelsByHost = useUiStateStore((state) => state.fleetEnvironmentLabelsByHost);
  return environmentId === null || presentation === null
    ? null
    : projectEnvironmentPresentation(
        environmentId,
        presentation,
        customDisplayNames,
        fleetLabelsByHost,
      );
}

export function usePrimaryEnvironment(): EnvironmentPresentation | null {
  return useEnvironment(usePrimaryEnvironmentId());
}

export function useEnvironmentHttpBaseUrl(environmentId: EnvironmentId | null): string | null {
  const prepared = usePreparedConnection(environmentId);
  return Option.isSome(prepared) ? prepared.value.httpBaseUrl : null;
}

export function useRelayEnvironmentDiscovery(): Discovery.RelayEnvironmentDiscoveryState {
  return useAtomValue(relayEnvironmentDiscovery.stateValueAtom);
}

/**
 * The account's T3 Connect machines for a view that keeps one in front of the user. A refresh
 * empties the list until it answers; the machines last seen stay meanwhile.
 */
export function useRetainedRelayEnvironments() {
  const discovery = useRelayEnvironmentDiscovery();
  const [seen, setSeen] = useState(discovery.environments);
  const emptied = discovery.refreshing && discovery.environments.size === 0;
  if (!emptied && seen !== discovery.environments) setSeen(discovery.environments);
  return emptied ? seen : discovery.environments;
}

export function useEnvironmentIdentities() {
  const identities = useAtomValue(environmentSummaries.identitiesAtom);
  const catalog = useAtomValue(environmentCatalog.catalogValueAtom);
  const customDisplayNames = useUiStateStore((state) => state.environmentDisplayNames);
  const fleetLabelsByHost = useUiStateStore((state) => state.fleetEnvironmentLabelsByHost);

  return identities.map((identity) => {
    const entry = catalog.entries.get(identity.environmentId);
    return {
      environmentId: identity.environmentId,
      label: resolveEnvironmentDisplayLabel({
        environmentId: identity.environmentId,
        originalLabel: identity.label,
        candidateUrls: entry ? collectCatalogCandidateUrls(entry) : [],
        customDisplayNames,
        fleetLabelsByHost,
      }),
    };
  });
}

export function usePullRequestsSupported() {
  return useAtomValue(environmentSummaries.pullRequestsSupportedAtom);
}

export function useIssuesSupported() {
  return useAtomValue(environmentSummaries.issuesSupportedAtom);
}

export function useEnvironmentMachines() {
  return useAtomValue(environmentSummaries.machineByIdAtom);
}

export function useConnectedEnvironmentIds() {
  return useAtomValue(environmentSummaries.connectedEnvironmentIdsAtom);
}
