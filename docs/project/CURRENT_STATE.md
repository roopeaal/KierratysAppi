# Current state

- **2 Dec barcode corrections (local `dff0bb8`):** 15 exact Finnish packaging
  variants now use linked, producer-backed part observations ahead of older
  community data. On the fixed 52-product offline Chrome panel, all reference
  checks matched for 52/52 products (before 37/52) and 78/78 checks (before 55/78)
  in each language. The 37 previous full matches were unchanged. No external
  requests or page errors; both validation commands passed. Not an independent
  coverage estimate, physical-camera test or release. See [testing](../testing.md).

- **29 Nov source update:** Location supports horizontal map drag without scrolling the page, with OpenStreetMap credit above the map. The guide adds offline HSY category browsing for matching municipalities, and Identify adds a material-code shortcut. Secondary screens use tighter spacing. Tile viewport and IP go to OpenStreetMap; exact markers stay on device. See [testing](../testing.md) and [store handoff](../../mobile/store/submission.md).

- Offline barcode lookup bundles 93 primary Open Food Facts observations (223 parts) and 818 supplemental observations (976 parts): 911 distinct GTINs, all partial community data under ODbL 1.0 / DbCL 1.0. In the 93-code primary set, 92 codes have at least one destination (215/223 parts); individually reviewed exact-GTIN records take priority. Licensing does not verify a variant or establish completeness; the independent benchmark was not imported.

- The school assessment uses the existing team app and its [browser walkthrough](../setup.md#esittele-selaimessa). A fresh install reproduced the web-enhanced native press-state type mismatch; the shared style callback now promises only `pressed`. No new device binary, experimental model, or public release is included.

- The 2026-11-21 team snapshot uses one light canvas for Home, utility pages,
  startup and browser chrome. Home says “Katso yhteenveto” / “View summary”;
  the chart still covers seven days. On standalone iPhone build 0.1.0 (29),
  the owner confirmed the app stayed light and the shortcut opened.

- Native tactile buttons pass React Native's `pressed` state without a
  web-only hover field. Browser interaction and reduced motion are unchanged.

- Direct barcode lookup reads structured Open Food Facts packaging and
  refreshes name-only results online. A separate, manually checked Finnish
  packaging record for `6415600502078` supplies the 1.5 L deposit bottle offline.
  Other bottle/can records do not inherit that deposit status. Included in
  build 29; see ../testing.md for validation.

- Home has illustrated search and shortcuts, optional nearby results and recent
  history using packaging observations. The shared material illustrations do not
  imply acceptance. Compact OpenStreetMap credit links to the licence; Location
  retains retrieval date, freshness warning and full credit.
- Opt-in foreground location shares one in-memory fix for up to one minute.
  Native address estimates and photo sorting retain sources and fallbacks.
  Pictures of collection points are labelled examples, not actual site photos.
- Saving a local recycling entry shows a reduced-motion-aware confirmation.
  No account, sound, model or backend endpoint was added.
- Local branch `codex/security-hardening` hardens external URLs, bounded/cancellable
  lookups, provider amplification, API origins/Host/quotas/timeouts and private logs.
  Deletion invalidates old lookup work; local storage is schema/size validated.
  Native config closes production cleartext/ATS exceptions, backup and unused OTA.
  Web exports add restrictive CSP/headers; Zod runs without eval/JIT. Web builds
  use identical explicit environment configuration for JavaScript and headers.
  Six dependency version corrections reduce the unchanged audit from 22 findings
  to zero. Weekly scheduled auditing uses that same policy, not exemptions.
  See ../security.md for findings, primary research, reproductions and release gates.
  These are local changes, not installed binaries, new GitHub CI or a production GO.
  Current validation: 2,165 tests; all scoped gates and all-platform JS exports;
  Doctor 20/20; 4 actual-CSP, 8 real-model and 8 FI/EN fixture cases plus Overview
  deletion/persistence regression pass. Production native config introspection passes.
- Local source `63e6949` adds a single-first confirmation:
  Yes enters material questions; No reveals the next three ranked supported
  objects plus None. Weak/close ranks show choices immediately; unknown/multiple
  retain retake/guide recovery. Native and server share the display-only policy.
  No model weights, accuracy claim, sorting rules, phone install or push changed.
  Expanded server JSON is opt-in; legacy clients retain their three-item v1 shape.
  Eight actual-model Chrome cases and eight FI/EN fixture UI scenarios pass;
  Overview FI/EN recording/correction/privacy regression also passes.
  Final validate: 2,111 tests, types, lint, boundaries and builds pass; scoped
  mobile/backend/shared gates and all-platform JS export also pass. Upstream
  Rdotcom HSY parsing changes (`07fc735`, PR #47) are retained byte-unchanged.
- The app retains mobile/backend/shared boundaries. Native image inference is
  on-device; Expo Go/browser suggestions use explicit own-computer server consent.
- Owner-requested OpenAI retirement removes its provider, API routes/configuration,
  UI entry, FI/EN text, contracts and paid-only QA tools. Old /photo bookmarks
  redirect to /local-photo; old paid HTTP endpoints are absent, not a fallback.
  Shared image sanitization and native camera guards remain independent.
  Removal source `f0b3349` is published in KierratysAppi/main; no native reinstall.
  Follow-up `7022f66` passes CI 44187544355, Security 44187544303 and Windows
  44187891912, including actual-model Chrome/Edge and all-platform JS exports.
- Owner authorized main publication on 2026-11-17. KierratysAppi/main now contains
  tested migration `ec1e137` (code `774ad41`); no private experiment ancestry was shared.
- Picomatch and Micromatch are genuinely absent from the installed graph.
  Eight pinned tool callers use an original bounded Minimatch 11 adapter.
  Historical migration audit passed with 22 lower findings; current local audit is zero.
- GitHub CI 44177999529 and Security 44177999523 pass. Windows 44178058438
  passes real glob/tool contracts, frozen model parity, all-platform JS exports
  and actual Chrome/Edge consent/image/guidance/offline flows.
- OpenAI-retirement baseline: 2,093 tests, typechecking/builds, Expo Doctor 20/20,
  all-platform JS exports and eight actual-model Chrome cases pass. Models,
  sorting data and persisted recycling records are unchanged by provider removal.
  Independent FI/EN Overview browser checks also pass after migrating photo
  fixtures to the free protocol, including material correction without duplicates.
- Native iPhone build 23 is unchanged. Physical Samsung, general recognition
  accuracy, memory/energy and store/production readiness are not certified.
- Eleven concise docs and 38 byte-pinned QA protocols remain. Historical archive
  is preserved in KeepItGreen `21e27aa`; no KeepItGreen app changes were pushed.
- Previous main delivery was owner-authorized; this security task authorizes no
  push, installation or public deployment. KeepItGreen and phone are unchanged.
  Evidence: ../testing.md.
