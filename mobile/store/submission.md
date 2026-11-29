# Store handoff — Finland

This is a source update, not approval to submit an app. The public privacy and support pages, distribution signing, store declarations and final device evidence remain open.

- Local checks: `pnpm validate`, `pnpm security:audit`, `pnpm test:store`, `pnpm test:web:assessment` and `pnpm test:web:recognition`. Use the evidence and setup under [testing](../../docs/testing.md) and [setup](../../docs/setup.md).
- iOS: stage the pinned resources using `mobile/app/modules/local-vision/ios/store-assets.rb`; use an iPhoneOS Release archive and verify the app with `scripts/qa/check-ios-release-app.mjs`, `store-assets.rb --app` and `scripts/qa/check-ios-privacy.py`. A simulator result or Apple Development signature is not distribution evidence.
- Android: generate the production project and run Gradle `:app:bundleRelease`. Inspect the actual AAB with `scripts/qa/check-store-aab.py` and `bundletool validate`. A JavaScript export or emulator result does not establish physical Samsung operation.
- On release-signed devices, check visible launch without Metro, camera and barcode, airplane-mode fallback, denied permissions, relaunch, accessibility and whether update preserves local data. Match the final package against the [privacy review](privacy-review.md) and [store copy](listing.json).
- Before submission, check the current [Apple SDK requirements](https://developer.apple.com/news/upcoming-requirements/), [Google Play target SDK](https://developer.android.com/google/play/requirements/target-sdk) and [16 KiB support](https://developer.android.com/guide/practices/page-sizes).
