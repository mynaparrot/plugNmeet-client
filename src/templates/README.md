# plugNmeet Client Template Author Reference

Working reference for templates under `client/src/templates`.

## 1. Trust and boundaries

- Templates are reviewed, compiled-in source modules, not remotely loaded code.
- The `oxlint` import rule is an architectural boundary, not a security boundary.
- Stable SDK blocks/actions enforce client checks so templates do not accidentally bypass normal behavior.
- Client checks are not hard security. `plugNmeet server`, NATS, and LiveKit remain the real authorization boundaries.
- Trusted templates can intentionally bypass client restrictions through `sdk/unstable` and own the result.

## 2. Directory ownership

- `templates/default/`: default `Layout`, `Header`, `Footer`, and named screens.
- `templates/media-room/`: example meeting-room template with a custom header, neutral stage surface, docked `Participants`/`Chat` panels, and a right-hand vertical control rail (bottom dock on mobile).
- `templates/stage/`: example presentation template with full-bleed styling, a custom floating control deck, floating side panels, and custom `Loading`/`Error`/`Landing`/`Waiting` screens composed from SDK primitives.
- `templates/sdk/`: public stable SDK plus explicit `controls`, `ui`, `landing`, and `unstable` entry points.
- `templates/registry.ts`: template discovery and selection.
- `engine/templates/`: template runtime, readiness markers, fallback, and error boundaries.
- Core controllers, dialogs, PiP, audio, and other always-mounted services stay outside `TemplateRoot`.
- Keep one core runtime. Put feature logic in existing core feature locations; templates should compose views, not fork engines or stores.

## 3. Creating a template

Add `src/templates/<id>/index.ts` with a unique `id` and lazy screens:

```ts
import { lazy } from 'react';
import { defineTemplate } from '../sdk';

export default defineTemplate({
  id: 'acme',
  name: 'Acme',
  Layout: lazy(() => import('./Layout')),
  Loading: lazy(() => import('./screens/Loading')),
  Error: lazy(() => import('./screens/Error')),
});
```

- `Layout` is required. `Loading`, `Error`, `E2EEKey`, `Landing`, and `Waiting` are optional.
- `Loading` may be a tiny synchronous component (imported eagerly). It then renders without a
  Suspense fallback on boot and is reused while the template's lazy screens load, so the default
  loading page never flashes. Lazy `Loading` screens are still supported.
- The registry auto-discovers `src/templates/*/index.ts` and skips `sdk`. Duplicate ids throw.
- Room selection uses the local Layout choice from Room Settings -> Application, then `?layout=<id>`, then config `defaultLayout`, then `default`. Unknown ids warn and are skipped.
- The local Layout choice is an in-session room choice only; recorder and pre-room behavior are unchanged.
- `useTemplate()` returns the effective committed template id for the current screen, including fallback to `default`.
- Pre-room screens (`loading`, `error`, `e2ee`, `landing`, `waiting`) use `default` for a recorder. The room screen keeps its resolved room template.
- A missing non-default screen uses the default template's screen. A non-default screen/lazy failure also falls back to the default screen; a default failure goes to fatal recovery.
- `TemplateRoot` switches with `startTransition`; connection, store, controllers, and services stay mounted.

## 4. Imports and SDK subpaths

Import from SDK subpaths, not core internals:

```ts
import { useBlockState, openDialog, Whiteboard } from '../sdk';
import { MicIcon, MoreMenuIcon } from '../sdk/controls';
import { ActionButton, Modal } from '../sdk/ui';
import { JoinModal, DevicePanel } from '../sdk/landing';
import { store } from '../sdk/unstable';
```

- `../sdk`: template types, `defineTemplate`, `useBlockState`, `useTemplate`, actions, stage/panel/header blocks, `DefaultStage`, `LayoutWrapper`, `useVideoLayout`, `useMainAreaState`, `useMainAreaCustomCSS`, `APP_LAYOUT_CLASSES`, and landing controller hooks.
- `../sdk/controls`: footer control blocks.
- `../sdk/ui`: selected UI primitives and types.
- `../sdk/landing`: `JoinModal`, `DevicePanel`, `QueuePanel`, `LoadingIcon`, `Volume`.
- `../sdk/unstable`: trusted-template low-level access.
- Relative imports within `src/templates` (including another template) are allowed. Do not import `components`, `helpers`, `store`, `engine`, `styles`, or `assets` directly from core.
- The main barrel excludes controls, UI, and unstable exports to avoid eager coupling and heavy imports such as webcam/Twilio code.

## 5. Current blocks and naming

Footer controls are in `sdk/controls`; all use the `Icon` suffix except `LeaveButton`:

`MicIcon`, `WebcamIcon`, `ScreenShareIcon`, `WhiteboardIcon`, `ReactionsIcon`, `NotepadIcon`,
`PollsIcon`, `BreakoutIcon`, `TranslationIcon`, `RecordingIcon`, `InsightsAiChatIcon`,
`ParticipantsIcon`, `ChatIcon`, `MoreMenuIcon`, and `LeaveButton`.

Stage: `Webcams` (`mode="grid" | "vertical"`), `ScreenShare`, `Whiteboard`,
`ExternalMediaPlayer`, `ExternalLink`, `Transcription`, `InsightsAiChat`, `ActiveSpeakers`.
`DefaultStage` composes these with the ready-made main-area layout.

`LayoutWrapper`, `useVideoLayout`, `useMainAreaState`, and `useMainAreaCustomCSS` expose the generic
main-area wrapper, layout state, and responsive class helpers with their public prop/parameter types.
`APP_LAYOUT_CLASSES` provides the shared responsive layout class strings. The included `media-room`
example composes a custom `Header`, `Stage`, and `ControlRail` using `Webcams`, `ScreenShare`,
`ActiveSpeakers`, `Participants`, and `Chat`; see `media-room/README.md` for the structure and
styling pattern.

Panels: `Chat`, `Participants`, `Polls`, `BreakoutRooms`, `SharedNotepad`, and reusable `SidePanel`.
Panel blocks accept `onResizeStateChange`. `SidePanel` also supports `unmount`, `isFloating`, and
`panelClass`; pass the resize boolean into default-like composition for `side-panel-resizing` and
`transition-none!`.

`SharedNotepad` slots:

```tsx
<SharedNotepad slot="central" />
<SharedNotepad slot="panel" onResizeStateChange={setIsResizing} />
```

- `slot="auto"` (default) picks central content or panel placement.
- `slot="central"` renders only in central placement; `slot="panel"` renders only in side/floating placement.
- Both slots may be mounted together; only the matching one renders. Panel placement keeps `unmount={false}`.

Header blocks: `Logo`, `RoomTitle`, `Duration`, `ConnectionStatus`, `CountdownTimer`,
`DarkThemeSwitcher`, `UserNotifications`, `VolumeControl`, `AIAgentStatus`, `BackToMainButton`,
`MediaDegradationBanner`, and `HeaderMenu`. `RoomTitle` accepts an optional `className` that
replaces its default header text presentation; omit it for the standard header look.

Preserve default compatibility hooks when reusing the default look: `#main-header`, `#main-footer`,
`#main-area`, `.inner`, `.middle-area`, `.plugNmeet-app-main-area`, `.side-panel-resizing`,
`.transition-none!`, and shared `.pnm-*` block classes. `designCustomization` and shared block CSS
rely on these anchors.

## 6. `useBlockState` and locks

`useBlockState(id)` returns exactly `{ allowed, active, isLocked? }`.

```ts
const { allowed, active, isLocked } = useBlockState('microphone');
```

- `allowed`: feature/role/recorder/permission visibility for the block.
- `active`: current enabled/open stage or panel state.
- `isLocked`: present only for meaningful controls: `microphone`, `webcam`,
  `screenShareControl`, `whiteboardControl`, and `notepadControl`. Other ids omit it.
- Media locks use `!isAdmin && (userLock ?? roomDefaultLock)`. Microphone also locks AI session
  observers, including admins. Whiteboard control locks for AI workspace/presenter-board control,
  not editing `lockWhiteboard`. Notepad control locks for floating presenter-pad control, not
  editing `lockSharedNotepad`.
- Locked controls stay visible (`allowed` may remain true); render them as disabled/locked instead of hiding them.
- Unknown/unavailable ids return `{ allowed: false, active: false }`.

Viewing media is separate from publishing permission:

- Stage `webcams` and `screenShare` remain allowed when `allowWebcams`/`allowScreenShare` are false.
  Their `active` state follows joined media, and `HandleMediaTracks` applies the viewing filter.
- `webcam` and `screenShareControl` apply publishing feature/role/lock gates.
- Recorder behavior is owned by block state: interactive controls are hidden/limited while allowed stage content can remain visible.

## 7. Stage composition and local display

Default precedence is: Screen Share > Whiteboard > External Media > External Link > Central Shared Notepad.

For intentional side-by-side local presentation of already-active blocks:

```tsx
<Whiteboard />
<ExternalMediaPlayer display="whenActive" />
<ExternalLink display="whenActive" />
```

- `display` defaults to `'default'` and preserves the existing precedence chain.
- `display="whenActive"` ignores whiteboard/external-media/external-link peer flags in that block's
  local precedence check, so allowed active blocks can render alongside each other.
- Screen share still suppresses both blocks; feature/role/recorder/active gates remain.
- Whiteboard needs no display prop. `DefaultStage` uses the default behavior with no override.
- This changes only local rendering of already-active state. Core Stage Coordinator activation,
  room-wide visibility/exclusivity, server metadata, and default markup are unchanged.

## 8. UI and dialogs

`sdk/ui` re-exports thin primitives from core: `Modal`, `ConfirmationModal`, `ActionButton`,
`Dropdown`, `Checkbox`, `FormattedInputField`, `RadioOptions`, `RangeSlider`, `SettingsSwitch`,
`Tabs`, and `Tooltip`, with their public prop/option types. Store-aware feature dialogs,
`CoreDialogHost`, and `ReconnectingIndicator` are not exported; core owns that host outside templates.

Typed dialogs are opened from the main SDK:

```ts
openDialog('logoutConfirmation'); // allowed only with block 'leave'
openDialog('speechSettings'); // allowed only with block 'translation'
```

Disallowed or unknown ids no-op. Add new ids only when a real template consumer needs one.

## 9. Stable actions

`actions.ts` currently exports:

- `setWhiteboardActive(active)` and `setSharedNotepadActive(active)`: Stage Coordinator intents,
  returning `Promise<StageActionResult>`.
- `toggleSharedNotepad()`: shared-notepad activation/toggle logic with AI/presenter/side-panel rules.
- `switchTemplate(id)`: sets the local in-session Layout choice for the room when `id` is a compiled-in template; unknown ids are ignored.
- `openPanel('chat' | 'participants' | 'polls' | 'breakoutRooms')` and `closePanel()`.
- `openDialog('logoutConfirmation' | 'speechSettings')`.

Feature/role/lock-disallowed calls no-op or return the coordinator failure shape. The stable surface grows on demand; media/recording actions are not implemented yet.

## 10. `sdk/unstable`

Current runtime exports:

- Redux: `store`, `useAppSelector`, `useAppDispatch`.
- API/errors: `sendAPIRequest`, `getPnmApiError`, `isPnmApiError`, `toPnmApiError`,
  `wrapPnmApiErrorBytes`.
- LiveKit accessors: `getMediaServerConn`, `getMediaServerConnRoom`.
- NATS accessor: `getNatsConn`.

Type-only exports: `RootState`, `AppDispatch`, `PnmApiError`, `IConnectLivekit`, `ConnectNats`.

- `sdk/unstable` is not re-exported from the main barrel or `sdk/ui`; the template static-store imports are the documented exception (§11).
- It is for reviewed compiled-in trusted templates, may change, and gives full low-level flexibility.
  Templates can intentionally bypass client restrictions and own the resulting behavior.
- Use existing shared store/connections. Connection constructors, lifecycle starters, and shared
  connection ownership stay in core; do not start independent connections.
- `sendAPIRequest` posts to configured `/api` with the current token and normalizes failures to
  `PnmApiError` (or wrapped error bytes for `arraybuffer`); a 401 requests token renewal.
- Advanced templates must handle reconnects, cleanup, StrictMode/unmounts, and avoid duplicate
  subscriptions or writers.

## 11. Static-store exception

The default and media-room templates stay on stable APIs except intentional static reads:

- `default/Header.tsx`, `default/Footer.tsx`, `media-room/Header.tsx`, `media-room/ControlRail.tsx`, and
  `stage/StageConsole.tsx` import only `store` from `../sdk/unstable` and read
  `store.getState().session.currentUser?.isRecorder`.
- `useCurrentUser` was intentionally removed; do not add it back.

## 12. Styling

- Core sets `data-template="<effective-id>"` on `document.documentElement` and the screen wrapper,
  so `[data-template='<id>']` also reaches portals rendered outside the app root.
- Put template-specific CSS in `@layer template`, scoped under your template id. Tailwind utilities
  remain in `utilities` and win normally.

```css
@layer template {
  [data-template='acme'] .acme-grid {
    display: grid;
  }
}
```

- Shared block CSS lives in `components`; media utility rules remain in `utilities`. Reuse `.pnm-*`
  classes and do not depend on `#main-area.fullWidthMainArea` for block styling.
- If reusing default visual behavior, preserve its compatibility anchors/classes used by
  `designCustomization` (`#main-area`, `#main-header`, `#main-footer`, `.waiting-room`,
  `.error-app-bg`, `.footer-icon-bg`, `.side-panel-bg-color`, `.primary-button`, `.secondary-button`,
  and related anchors).
- Templates own desktop/mobile/tablet layout, orientation, dark mode, and RTL correctness.
- Prefer template-owned classes over overriding default utilities. When a visual override must beat
  a utility, keep it to a single narrow `!important` scoped under the template id (for example the
  transparent `#main-header` in `stage/style.css`), and never add `overflow` to header/footer/panel
  roots.

## 13. Loading, readiness, and switching

- Core template-screen Suspense uses the existing animated `Loading` fallback; follow existing lazy/fallback conventions for heavy blocks instead of showing blank frames.
- Core renders `data-pnm-screen` and `data-template` wrappers. `data-pnm-ready="room"` is set by
  `RoomReadySentinel` only after the lazy room `Layout` actually mounts.
- Error/E2EE screens use core `#errorPage` and `data-pnm-screen="error" | "e2ee"` markers.
- Live template switches preserve the connection, store, controllers, and services; `startTransition`
  keeps the current subtree until the new lazy screen commits.

## 14. Author checklist

- Verify feature/permission/recorder behavior through SDK blocks/actions and decide how locked
  controls should look.
- Check desktop, mobile, tablet, portrait/landscape, light/dark, and RTL.
- Keep heavy features behind existing lazy boundaries; do not statically import them into the template entry.
- Keep render views remount-safe; clean up listeners/subscriptions/writers you create.
- Run focused tests, TypeScript, and oxlint/oxfmt for the template changes.
