import { type ServerLifecycleWelcomePayload } from "@t3tools/contracts";
import { scopedProjectKey, scopeProjectRef } from "@t3tools/client-runtime/environment";
import {
  Outlet,
  Link,
  redirect,
  createRootRoute,
  type ErrorComponentProps,
  useLocation,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { msg, T, useGT, Var } from "gt-react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { APP_DISPLAY_NAME, APP_VERSION } from "../branding";
import { AppSidebarLayout } from "../components/AppSidebarLayout";
import { CommandPalette } from "../components/CommandPalette";
import { CustomSnoozeDialogHost, UseInAnotherAppDialogHost } from "../components/LazyRootDialogs";
import { AddProjectToMachineDialogHost } from "../components/AddProjectToMachineDialog";
import { ThreadHandoffDialogHost } from "../components/chat/ThreadHandoffDialog";
import { ThreadGroupDialogHost } from "../components/ThreadGroupDialog";
import { ThreadPopoutHost } from "../components/ThreadPopoutHost";
import { GuestShareDialogHost } from "../components/chat/GuestShareControls";
import { ThreadWorkspaceDialogHost } from "../components/chat/ThreadWorkspaceDialog";
import { ConfirmDialogHost } from "../components/ConfirmDialogHost";
import { WorktreeLayoutApprovalDialogHost } from "../components/WorktreeLayoutApprovalDialogHost";
import { DevReplayHost } from "../components/DevReplayHost";
import { FirstRunGate } from "../components/onboarding/FirstRunGate";
import { ConnectOnboardingDialog } from "../components/cloud/ConnectOnboardingDialog";
import { RelayClientInstallDialog } from "../components/cloud/RelayClientInstallDialog";
import { SshPasswordPromptDialog } from "../components/desktop/SshPasswordPromptDialog";
import { SnapShotCoordinator } from "../components/desktop/SnapShotCoordinator";
import { DesktopAppActivationCoordinator } from "../components/desktop/DesktopAppActivationCoordinator";
import { DesktopWebLinkCoordinator } from "../components/desktop/DesktopWebLinkCoordinator";
import { RunningThreadKeepAlive } from "../components/desktop/RunningThreadKeepAlive";
import { ReopenClosedViewShortcut } from "../components/ReopenClosedViewShortcut";
import { isShellLessPage } from "../components/sidebar/mainAppLocation";
import { ProjectCloneToastCoordinator } from "../components/ProjectCloneToastCoordinator";
import { ConnectDeviceApprovalCoordinator } from "../components/ConnectDeviceApprovalCoordinator";
import { ChatGptWelcomeCoordinator } from "../components/settings/ChatGptWelcomeCoordinator";
import { ThemeEditorHost } from "../components/settings/ThemeEditorHost";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { Button } from "../components/ui/button";
import { StandalonePage, StandalonePageHeader } from "../components/ui/standalone-page";
import { SharedTooltipProvider } from "../components/ui/shared-tooltip";
import { AnchoredToastProvider, ToastProvider } from "../components/ui/toast";
import { isElectron } from "../env";
import {
  GOOGLE_RETRO_FONTS_URL,
  RETRO_FONT_DEFINITIONS,
  resolveWallpaperAccent,
} from "~/wallpaper";
import { useClientSettings } from "../hooks/useSettings";
import {
  deriveLogicalProjectKeyFromSettings,
  derivePhysicalProjectKeyFromPath,
  selectProjectGroupingSettings,
} from "@t3tools/client-runtime/state/project-grouping";
import { useUiStateStore } from "../uiStateStore";
import { configureClientTracing } from "../observability/clientTracing";
import {
  peekResolvedServerAuthGateState,
  resolveInitialServerAuthGateState,
} from "../environments/primary";
import { GUEST_PAGE_PATH } from "../guestPage";
import { hasHostedPairingRequest, isHostedStaticApp } from "../hostedPairing";
import { useHostedPromptLinkLanding } from "../components/promptLinks/HostedPromptLinkLanding";
import { isLocalEnvironmentDisabled } from "../localEnvironment";
import { useAtomValue } from "@effect/atom-react";
import { primaryServerConfigAtom, primaryServerWelcomeAtom } from "../state/server";
import { readProject } from "../state/entities";

import { getDesktopSnapShotBridge } from "../lib/desktopSnapShot";
import { isChunkLoadError } from "../lib/chunkReloadGuard";
import { shouldResumeSnapShotSetupOnStartup } from "../lib/snapShotSetupResume";

let clientTracingRequested = false;

// Confirming a hosted pairing link strips its token from the URL, which reloads the routes; the
// page must stay on its result instead of falling through to the hosted app.
let hostedPairingPageOpened = false;

function ensureClientTracingConfigured(): void {
  if (clientTracingRequested) return;
  clientTracingRequested = true;
  void configureClientTracing();
}

function finalizeAuthenticatedBeforeLoad(
  authGateState: Awaited<ReturnType<typeof resolveInitialServerAuthGateState>>,
  pathname: string,
) {
  if (authGateState.status === "authenticated") {
    ensureClientTracingConfigured();
  }
  if (
    authGateState.status === "authenticated" &&
    getDesktopSnapShotBridge() &&
    shouldResumeSnapShotSetupOnStartup() &&
    pathname !== "/settings/snap-shot"
  ) {
    throw redirect({ to: "/settings/snap-shot", replace: true });
  }
  return {
    authGateState,
  };
}

export const Route = createRootRoute({
  beforeLoad: ({ location }) => {
    if (location.pathname !== "/pair") hostedPairingPageOpened = false;
    // Guest links open on the owner's tunnel host in a browser with no T3 session, and must
    // not trigger pairing or an environment connection.
    if (location.pathname === GUEST_PAGE_PATH) {
      return {
        authGateState: {
          status: "guest",
        } as const,
      };
    }

    const currentUrl = new URL(window.location.href);
    if (
      location.pathname === "/pair" &&
      (hostedPairingPageOpened || hasHostedPairingRequest(currentUrl))
    ) {
      hostedPairingPageOpened = true;
      return {
        authGateState: {
          status: "hosted-pairing",
        } as const,
      };
    }

    if (isLocalEnvironmentDisabled() || isHostedStaticApp(currentUrl)) {
      return {
        authGateState: {
          status: "hosted-static",
        } as const,
      };
    }

    // Return synchronously once authenticated so thread switches skip async router microtasks.
    const cachedAuth = peekResolvedServerAuthGateState();
    if (cachedAuth !== null) {
      return finalizeAuthenticatedBeforeLoad(cachedAuth, location.pathname);
    }

    return resolveInitialServerAuthGateState().then((authGateState) =>
      finalizeAuthenticatedBeforeLoad(authGateState, location.pathname),
    );
  },
  component: RootRouteView,
  errorComponent: RootRouteErrorView,
  notFoundComponent: RootRouteNotFoundView,
  head: () => ({
    meta: [{ name: "title", content: APP_DISPLAY_NAME }],
  }),
});

function RootRouteNotFoundView() {
  return (
    <main className="flex min-h-0 min-w-0 flex-1 items-center justify-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <h1 className="text-lg font-medium text-foreground">
          <T>Page not found</T>
        </h1>
        <p className="text-sm text-muted-foreground">
          <T>
            This link doesn't point to a page in <Var>{APP_DISPLAY_NAME}</Var>. Go home to choose a
            project or start a thread.
          </T>
        </p>
        <Button render={<Link to="/" replace />}>
          <T>Go home</T>
        </Button>
      </div>
    </main>
  );
}

function RootRouteView() {
  // Above every branch: app services raise toasts for the whole page, so the surface they write to
  // must not unmount when the root switches branches (for example /welcome to the app shell).
  return (
    <ToastProvider>
      <AnchoredToastProvider>
        <WallpaperAppearanceSync />
        <RetroFontAppearanceSync />
        {/* One tooltip for every trigger in the app: mounting a tooltip per trigger made opening a
            thread, panel or message pay for tooltips nobody hovers. */}
        <SharedTooltipProvider>
          <RootRouteBranch />
        </SharedTooltipProvider>
      </AnchoredToastProvider>
    </ToastProvider>
  );
}

type RootBranchKind = "bare" | "welcome" | "app";

function resolveRootBranchKind(pathname: string): RootBranchKind {
  if (isShellLessPage(pathname)) return "bare";
  if (/^\/welcome\/?$/.test(pathname)) return "welcome";
  return "app";
}

function RootRouteBranch() {
  // Select the coarse branch kind so switching between chat threads never re-renders the shell.
  const branchKind = useLocation({
    select: (location) => resolveRootBranchKind(location.pathname),
  });
  const { authGateState } = Route.useRouteContext();
  const primaryEnvironmentAuthenticated = authGateState.status === "authenticated";
  // A sync IPC read; the setting only changes across a relaunch.
  const [localEnvironmentDisabled] = useState(isLocalEnvironmentDisabled);
  const isWelcome = branchKind === "welcome";
  // Once true, stays true: a visit to /welcome means the bootstrap already chose a route.
  const [returningFromWelcome, setReturningFromWelcome] = useState(isWelcome);
  if (isWelcome && !returningFromWelcome) setReturningFromWelcome(true);
  const hostedPromptLinkLanding = useHostedPromptLinkLanding(
    authGateState.status === "hosted-static",
  );

  if (branchKind === "bare") return <Outlet />;

  // Handle links before onboarding redirects lose them.
  if (hostedPromptLinkLanding !== null) {
    return hostedPromptLinkLanding;
  }

  if (authGateState.status !== "authenticated" && authGateState.status !== "hosted-static") {
    return <Outlet />;
  }

  // Settings can reopen /welcome mid-session, so it mounts everything the app does except the
  // first-run gate and the event router, whose first navigation would leave the page.
  const appHosts = (
    <>
      {/* Pairing links confirm through ConfirmDialogHost, so this mounts alongside it. */}
      {primaryEnvironmentAuthenticated || localEnvironmentDisabled ? (
        <DesktopWebLinkCoordinator />
      ) : null}
      {isElectron ? <RunningThreadKeepAlive /> : null}
      <RelayClientInstallDialog />
      <ConnectOnboardingDialog />
      <SshPasswordPromptDialog />
      <SnapShotCoordinator />
      <ReopenClosedViewShortcut />
      {/* Each of these draws in the window the user works in when it opens: see DialogWindow. */}
      <ConfirmDialogHost />
      <WorktreeLayoutApprovalDialogHost />
      <CustomSnoozeDialogHost />
      <ThreadGroupDialogHost />
      <GuestShareDialogHost />
      <ThreadHandoffDialogHost />
      <ThreadWorkspaceDialogHost />
      <ProjectCloneToastCoordinator />
      <ConnectDeviceApprovalCoordinator />
      <AddProjectToMachineDialogHost />
      <UseInAnotherAppDialogHost />
      {import.meta.env.DEV && primaryEnvironmentAuthenticated ? <DevReplayHost /> : null}
    </>
  );
  const appShell = (
    <CommandPalette>
      {/* Setup starts with an empty workspace, so the Welcome page has no thread list. */}
      <AppSidebarLayout showSidebar={!isWelcome}>
        <Outlet />
      </AppSidebarLayout>
      {/* Beside the layout, so a pop-out does not read the main window's sidebar state. */}
      <ThreadPopoutHost />
    </CommandPalette>
  );

  return (
    <>
      <ChatGptWelcomeCoordinator />
      {/* Outside the Welcome/app branch: leaving Welcome remounts that subtree, which would drop
          an activation in flight, such as the one that opens a project from Welcome. */}
      {primaryEnvironmentAuthenticated || localEnvironmentDisabled ? (
        <DesktopAppActivationCoordinator />
      ) : null}
      {isWelcome ? (
        <>
          {appHosts}
          {appShell}
        </>
      ) : (
        <FirstRunGate
          enabled={primaryEnvironmentAuthenticated}
          hostedStatic={authGateState.status === "hosted-static"}
        >
          {appHosts}
          {primaryEnvironmentAuthenticated ? (
            <EventRouter skipInitialBootstrapNavigation={returningFromWelcome} />
          ) : null}
          {appShell}
        </FirstRunGate>
      )}
      {/* Above both shells and the router, so drafts survive navigation, including to /welcome. */}
      <ThemeEditorHost />
    </>
  );
}

function WallpaperAppearanceSync() {
  const wallpaperMode = useClientSettings((settings) => settings.wallpaperMode);
  const wallpaperPreset = useClientSettings((settings) => settings.wallpaperPreset);
  const wallpaperAutoAccent = useClientSettings((settings) => settings.wallpaperAutoAccent);
  const wallpaperMessageOpacity = useClientSettings((settings) => settings.wallpaperMessageOpacity);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- synchronizes wallpaper dataset attributes and CSS variables on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (wallpaperMode === "none") {
      delete root.dataset.wallpaperActive;
      root.style.removeProperty("--wallpaper-accent");
      root.style.removeProperty("--wallpaper-message-opacity");
      root.style.removeProperty("--primary");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--focus");
      return;
    }

    root.dataset.wallpaperActive = "true";
    root.style.setProperty("--wallpaper-message-opacity", `${wallpaperMessageOpacity}%`);

    if (wallpaperAutoAccent) {
      const accent = resolveWallpaperAccent(wallpaperMode, wallpaperPreset);
      root.style.setProperty("--wallpaper-accent", accent);
      root.style.setProperty("--primary", accent);
      root.style.setProperty("--ring", accent);
      root.style.setProperty("--focus", accent);
    } else {
      root.style.removeProperty("--wallpaper-accent");
      root.style.removeProperty("--primary");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--focus");
    }
  }, [wallpaperMode, wallpaperPreset, wallpaperAutoAccent, wallpaperMessageOpacity]);

  return null;
}

function RetroFontAppearanceSync() {
  const retroFontPreset = useClientSettings((settings) => settings.retroFontPreset);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- synchronizes retro font stylesheet and font CSS variables on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (retroFontPreset === "none") {
      delete root.dataset.retroFont;
      root.style.removeProperty("--retro-font-family");
      return;
    }

    if (retroFontPreset !== "retro-code") {
      const linkId = "t3code-retro-fonts-stylesheet";
      if (!document.getElementById(linkId)) {
        const link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        link.href = GOOGLE_RETRO_FONTS_URL;
        document.head.appendChild(link);
      }
    }

    root.dataset.retroFont = retroFontPreset;
    const def = RETRO_FONT_DEFINITIONS[retroFontPreset];
    if (def?.family) {
      root.style.setProperty("--retro-font-family", def.family);
      root.style.setProperty("--font-mono", def.family);
      root.style.setProperty("--font-composer", def.family);
    }
  }, [retroFontPreset]);

  return null;
}
function RootRouteErrorView({ error }: ErrorComponentProps) {
  const router = useRouter();
  const gt = useGT();
  const message = errorMessage(error) ?? gt`An unexpected router error occurred.`;
  // Router pathname rather than window.location: desktop uses hash history, where the window path is always "/".
  const pathname = useLocation({ select: (location) => location.pathname });
  const report = errorReport(error, pathname);
  const restoreBundledFrontend = window.desktopBridge?.isCustomFrontend?.()
    ? window.desktopBridge.restoreBundledFrontend
    : undefined;

  return (
    <StandalonePage>
      <StandalonePageHeader title={gt`Something went wrong.`} description={message} />

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() =>
            isChunkLoadError(error) ? window.location.reload() : void router.invalidate()
          }
        >
          <T>Try again</T>
        </Button>
        <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
          <T>Reload app</T>
        </Button>
        {restoreBundledFrontend ? (
          <Button size="sm" variant="outline" onClick={() => void restoreBundledFrontend()}>
            <T>Use bundled frontend</T>
          </Button>
        ) : null}
        <CopyErrorButton report={report} />
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-border/70 bg-background/55">
        <p className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <T>Error report</T>
        </p>
        <pre className="max-h-64 overflow-auto border-t border-border/70 bg-background/80 px-3 py-2 text-xs whitespace-pre-wrap text-foreground/85">
          {report}
        </pre>
      </div>
    </StandalonePage>
  );
}

function CopyErrorButton({ report }: { report: string }) {
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    target: {
      target: "error-report",
      unavailableMessage: msg("Clipboard API is unavailable while copying error-report."),
      failureMessage: msg("Failed to copy error-report to the clipboard."),
    },
  });
  const gt = useGT();

  return (
    <Button size="sm" variant="outline" onClick={() => copyToClipboard(report)}>
      {isCopied ? <CheckIcon className="text-success" /> : <CopyIcon />}
      {isCopied ? gt`Copied` : gt`Copy error`}
    </Button>
  );
}

function errorMessage(error: unknown): string | null {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  if (typeof error === "string" && error.trim().length > 0) {
    return error;
  }

  return null;
}

function errorDetails(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error, null, 2);
  } catch {
    // oxlint-disable-next-line t3code/no-untranslated-copy -- error report pasted into bug reports
    return "No additional error details are available.";
  }
}

const MAX_ERROR_CAUSE_DEPTH = 5;

// Use only pathname to keep query tokens off the clipboard.
function errorReport(error: unknown, pathname: string): string {
  const lines = [
    `${APP_DISPLAY_NAME} ${APP_VERSION}`,
    `Path: ${pathname}`,
    `Time: ${new Date().toISOString()}`,
    "",
    errorDetails(error),
  ];
  let cause = error instanceof Error ? error.cause : undefined;
  for (let depth = 0; cause !== undefined && depth < MAX_ERROR_CAUSE_DEPTH; depth += 1) {
    lines.push("", "Caused by:", errorDetails(cause));
    cause = cause instanceof Error ? cause.cause : undefined;
  }
  return lines.join("\n");
}

function EventRouter({
  skipInitialBootstrapNavigation,
}: {
  readonly skipInitialBootstrapNavigation: boolean;
}) {
  const navigate = useNavigate();
  const router = useRouter();
  const projectGroupingSettings = useClientSettings(selectProjectGroupingSettings);
  const serverConfig = useAtomValue(primaryServerConfigAtom);
  const serverWelcome = useAtomValue(primaryServerWelcomeAtom);
  const handledBootstrapThreadIdRef = useRef<string | null>(null);
  const skipInitialBootstrapNavigationRef = useRef(skipInitialBootstrapNavigation);

  const handleWelcome = useEffectEvent((payload: ServerLifecycleWelcomePayload | null) => {
    if (!payload) return;

    void (async () => {
      if (!payload.bootstrapProjectId || !payload.bootstrapThreadId) {
        return;
      }
      const bootstrapProject = readProject(
        scopeProjectRef(payload.environment.environmentId, payload.bootstrapProjectId),
      );
      const bootstrapProjectKey =
        (bootstrapProject
          ? deriveLogicalProjectKeyFromSettings(bootstrapProject, projectGroupingSettings)
          : null) ??
        (serverConfig?.cwd
          ? derivePhysicalProjectKeyFromPath(payload.environment.environmentId, serverConfig.cwd)
          : null) ??
        scopedProjectKey(
          scopeProjectRef(payload.environment.environmentId, payload.bootstrapProjectId),
        );
      useUiStateStore.getState().setProjectExpanded(bootstrapProjectKey, true);

      if (router.state.location.pathname !== "/") {
        return;
      }
      if (skipInitialBootstrapNavigationRef.current) {
        skipInitialBootstrapNavigationRef.current = false;
        handledBootstrapThreadIdRef.current = payload.bootstrapThreadId;
        return;
      }
      if (handledBootstrapThreadIdRef.current === payload.bootstrapThreadId) {
        return;
      }
      await navigate({
        to: "/$environmentId/$threadId",
        params: {
          environmentId: payload.environment.environmentId,
          threadId: payload.bootstrapThreadId,
        },
        replace: true,
      });
      handledBootstrapThreadIdRef.current = payload.bootstrapThreadId;
    })().catch(() => undefined);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- expands the bootstrap project in the UI store and navigates the router on a server welcome
  useEffect(() => {
    handleWelcome(serverWelcome);
  }, [serverWelcome]);

  return null;
}
