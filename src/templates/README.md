# Templates

Public term: **template**. Use `template` in code, URLs (`?template=`), metadata, and docs; do not call templates "layouts".

Templates are compiled-in presentation modules under `client/src/templates`. Core owns connection, state, actions, permissions, locks, and lifecycle; templates own local composition, CSS, and responsive behavior. `server` and LiveKit remain the security authority.

## Directory map

- `sdk/`: public API surface. Import from `sdk`, `sdk/controls`, `sdk/ui`, `sdk/landing`, or `sdk/unstable` (plus relative files inside `src/templates`). Do not import core `components`, `helpers`, `store`, `engine`, `styles`, or `assets` directly.
- `registry.ts`: template auto-discovery, id resolution, and default-first ordering in `getTemplates()`.
- `default/`: complete built-in fallback template.
- `media-room/`, `stage/`, `webinar/`: example templates and reference implementations.
- `__tests__/` and `*/__tests__/`: registry and template tests.
- `engine/templates/` (outside this directory): core `TemplateRoot`, screen markers (`data-pnm-screen`, `data-pnm-ready`), `data-template`, fallback, and error boundaries. Templates do not own these.
- `.gitignore`: local/custom template directories are ignored by default; add new built-in template directories to its allowlist.

## Add and register a template

Create `src/templates/<id>/index.ts`:

```ts
import { lazy } from 'react';
import { defineTemplate } from '../sdk';

export default defineTemplate({
  id: 'acme',
  name: 'Acme',
  Room: lazy(() => import('./Room')),
  Loading: lazy(() => import('./screens/Loading')),
  Error: lazy(() => import('./screens/Error')),
});
```

- `Room` is required. `Loading`, `Error`, `E2EEKey`, `Landing`, and `Waiting` are optional lazy screens. A small synchronous `Loading` is supported and avoids the default Suspense fallback while the template's lazy screens load.
- The registry auto-discovers `src/templates/*/index.ts`, skips `sdk`, and throws on duplicate ids or a missing default export.
- A missing non-default screen uses the `default` template's screen. A render/lazy failure falls back to the `default` screen for that template; a `default` failure uses fatal recovery.
- Live switches use `startTransition`; connection, store, controllers, and services stay mounted. Keep views remount-safe and clean up subscriptions/listeners you create.
- Keep heavy features behind existing lazy boundaries; do not statically import them into the template entry.
- Optional screens accept these props: `Loading` `{ message }`; `Error` `{ title, text }`; `E2EEKey`, `Landing`, `Waiting`, and `Room` none.

## Selection and resolution

- Redux `roomSettings.selectedTemplateId` is the single committed selection source. `switchTemplate(id)` updates it for an allowed local change. Room metadata updates set it to `TemplateFeatures.template_id` when the template id or revision changes, `disable_runtime_change` is true, or `lock_for_users` applies to a non-admin user. Otherwise metadata updates preserve it; old servers without `TemplateFeatures` also preserve it.
- `registry.ts` resolves ids with `resolveRoomTemplateId`; `TemplateRoot` also honors an explicit `templateId` prop. Empty/unknown ids are skipped with a warning; the final fallback is always `default`.
- Non-recorder screens (`room`, plus `loading`, `error`, `e2ee`, `landing`, `waiting`): `selectedTemplateId` -> `?template=<id>` -> `config.js` `defaultTemplate` -> `default`. A committed selection therefore carries over to the room's loading/end/error screens; at startup nothing is selected yet.
- Recorder/RTMP-bot room screen: `?template=<id>` -> `selectedTemplateId` -> `config.js` `defaultTemplate` -> `default`.
- Recorder/RTMP-bot pre-room screens always render `default`.
- `useTemplate()` returns the effective template id for the current screen, including fallback to `default`.

## Template settings, Sync, and permissions

- Room metadata `TemplateFeatures` (`template_id`, `revision`, `disable_runtime_change`, `lock_for_users`) is authoritative. Local selection never implies a room-wide change; selection updates arrive through room metadata.
- `updateRoomTemplate(id)` sends the admin Sync request for a compiled-in template. The server updates room metadata and all clients follow it. Unknown ids are ignored.
- Room Settings -> Application shows the template selector when more than one template is registered, runtime changes are allowed (`!disable_runtime_change`), and the user is not a locked non-admin. Admins also see Sync when `TemplateFeatures` exists and `disable_runtime_change` is false.
- `disable_runtime_change`: selector and Sync are hidden; `switchTemplate` no-ops; metadata keeps `selectedTemplateId` on the room template. The server rejects in-session template updates.
- `lock_for_users`: the selector is hidden and `switchTemplate` no-ops for non-admins. Admins can still choose locally and Sync.
- Recorder/RTMP-bot sessions cannot switch templates locally.

## Recording and RTMP

- Full-screen cloud recording and RTMP start options can select a `RecorderBotOptions.template_id`. Each selector defaults to a valid configured `recorderBotOptions.templateId`, otherwise `default`.
- Recorder/RTMP-bot sessions use `default` for pre-room screens; their room screen follows the recorder resolution order above.

## Authoring rules

- Use SDK blocks and actions for features and permissions; they enforce feature, role, and lock checks. Use `useBlockState(id)` for `{ allowed, active, isLocked? }` and render locked controls disabled instead of hiding them.
- `sdk/unstable` is for trusted templates that need low-level access (shared store/connections, API, NATS/LiveKit accessors). Do not create parallel connections; own cleanup, reconnects, StrictMode, and duplicate-subscription risks.
- Core sets `data-template="<effective-id>"` on `<html>` and the screen wrapper. Put template CSS in `@layer template`, scoped under `[data-template='<id>']`; Tailwind utilities remain in `utilities`.
- When reusing the default visual look, preserve its `designCustomization` anchors and shared `.pnm-*` classes.
- Check desktop, mobile, tablet, portrait/landscape, light/dark, and RTL behavior for your template.

## Validation

Run from `client`:

- `pnpm test`
- `pnpm lint` (oxlint, oxfmt check, tsc)
- `pnpm build`
