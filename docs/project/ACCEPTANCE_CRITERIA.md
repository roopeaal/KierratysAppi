# Acceptance criteria

- Preserve mobile/backend/shared boundaries, strict contracts and versioned rules.
- Validate GTIN and external data; keep sources, jurisdiction, dates, version,
  uncertainty and explanation in every sorting answer. No guessed acceptance.
- A corrected barcode must use the exact consumer GTIN, distinguish its
  documented parts and preserve the partial-coverage notice. Compare offline
  results to source expectations in both languages; known-case regression
  evidence is not a market-wide coverage claim.
- Barcode/manual/guide/location/history/marking flows recover from unknown,
  offline, permission denial, timeout and missing provider data.
- Native processing remains local. Go/browser sends a bounded metadata-free
  image only after preview and separate consent to the visible server.
- FI/EN persists until changed; labels, focus, large text and reduced motion
  work. The app stays light even when the system requests dark appearance.
- Full validation, Expo health, relevant real-model/browser and platform/device
  checks must pass with scope recorded. Keep audit failures visible, never waived.
- Cleanup preserves app/model/data bytes, test coverage and required licences,
  leaves no broken current-doc links, and keeps historical files recoverable.
