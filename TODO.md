# TODO

Running list of deferred work and open questions. Add items here when they
come up in conversation but aren't the current focus. Delete or check off
once handled.

Format: `- [ ] <area>: <item> — <short why/context>`. Keep the why, drop
the item when done — git log is the history.

## Events / Automation

## Security

- [ ] Webhook tokens: add admin UI for listing / adding / rotating
      tokens inside the Webhook tab instead of requiring hand-editing
      `data/config/webhook.json`. Config surface exists; just missing
      the form.
- [ ] Token scoping: a webhook token can currently fire any external
      event type. When more external types exist, let tokens declare
      which event types they're allowed to inject.
- [ ] Full auth layer (Phase 1 of SaaS build) — JWT middleware, Supabase
      auth, rate limiting. See the SaaS implementation plan.

## Architecture

- [ ] Unified config hot-reload. Right now every consumer of a config
      section has to solve "did the user edit this?" on its own —
      Telegram/MCP-Ask via `reconnectConnectors`, opentypebb via lazy
      getters closing over `ctx.config` plus an `Object.assign` patch
      in the config PUT route, and anything holding a sub-reference
      (`const providers = ctx.config.marketData.providers` style) just
      goes stale. That's three different strategies living in one
      codebase, and the last patch (opentypebb lazy getters + ctx.config
      assign) is a band-aid that only works because `ctx.config`'s
      top-level object identity is preserved. What's missing: a single
      subscribe/publish surface over config sections (`configBus.on(
      'marketData', handler)` / `get('marketData')`) that writers hit
      once and consumers subscribe to, plus a file-watcher for the
      direct-edit case (people editing `data/config/*.json` in their
      editor bypass the PUT route entirely and still see stale behavior).
      Two-month-old config layer has been getting patched incrementally;
      worth doing one focused pass instead of another band-aid next time
      something goes stale.

## Tests

- [ ] Flaky parallel tests on Windows: `snapshot.spec.ts` ("rolls over to new chunk",
      "maintains correct index metadata") and `listener-registry.spec.ts` ("wildcard emits")
      pass in isolation but fail intermittently in full `pnpm test` run — likely file-system
      or async timing contention when many tests run concurrently. Consider `--pool=forks`
      in vitest config or adding `--sequence.concurrent=false` for these suites.

## Bugs

- [ ] Snapshot / FX: after currency conversion, snapshot values
      occasionally come out as wildly wrong numbers (reported, cause
      unknown). Likely a direction mistake (multiply vs divide) or
      precision loss going through `number` instead of `Decimal`.
      Start: `src/domain/trading/snapshot/service.ts` (only file in
      snapshot/ that touches fx) + `src/domain/trading/fx-service.ts`.
      When next triggered, capture: (a) the raw `netLiquidation` /
      currency on the account, (b) the rate FxService returned, (c) the
      final displayed value — the TODO can't be narrowed without a
      concrete data point.

## (seed more areas as they come up)
