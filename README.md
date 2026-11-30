<div align="center">

# KeepItGreen 🌱

### Scan smarter. Recycle better.

**An intelligent recycling assistant combining on-device AI, computer vision and source-backed recycling guidance.**

[![CI](https://github.com/roopeaal/KierratysAppi/actions/workflows/ci.yml/badge.svg)](https://github.com/roopeaal/KierratysAppi/actions/workflows/ci.yml)
[![Security](https://github.com/roopeaal/KierratysAppi/actions/workflows/security.yml/badge.svg)](https://github.com/roopeaal/KierratysAppi/actions/workflows/security.yml)
[![Windows recognition](https://github.com/roopeaal/KierratysAppi/actions/workflows/windows-browser-recognition.yml/badge.svg)](https://github.com/roopeaal/KierratysAppi/actions/workflows/windows-browser-recognition.yml)

**iOS · Android · Web | On-device AI · Offline-first · Privacy by Design**

[Key Features](#key-features) · [Technology](#technology) · [Security](#security--privacy-by-design) · [Quality](#software-quality--engineering) · [Try It](#try-keepitgreen) · [Documentation](#documentation)

</div>

---

## Recycling shouldn't be guesswork.

Where does the lid of a food container belong? What about a broken metal spoon, an unfamiliar package or an old electronic device?

**KeepItGreen makes finding the right recycling guidance easier.** Take a photo, scan a barcode or search for an item by name. KeepItGreen brings together visual recognition, product data, material information and source-backed sorting rules to help you make informed recycling decisions and find nearby collection points.

Behind its simple interface is a full-stack software system combining edge AI, native mobile engineering, open data, geospatial processing and a dedicated recycling decision engine. Built around Finnish recycling guidance, KeepItGreen demonstrates how advanced technology can solve an everyday sustainability challenge without making the experience more complicated.

## KeepItGreen in Numbers

| **2,316** | **5,753** | **913** | **21** |
| :---: | :---: | :---: | :---: |
| Automated tests passed | Recycling location records across Finland | Barcodes with local sorting guidance | AI object categories |

*Test results: November 29, 2026. Barcode coverage means at least one packaging component has guidance without an online lookup. Location records are derived from OpenStreetMap and have not all been physically verified. Object categories represent recognition suggestions, not guaranteed identification accuracy.*

## Key Features

| Feature | What it delivers |
| --- | --- |
| **AI Visual Recognition** | Take a picture or select an image. Machine learning suggests object types, with user confirmation before material-specific guidance is provided. |
| **Smart Barcode Scanner** | Scan a product barcode or enter it manually to retrieve available product-specific sorting information. |
| **Multi-material Recycling** | Get separate guidance for individual packaging components, such as a plastic tub, lid and aluminium foil, where component data is available. |
| **Intelligent Search & Recycling Guide** | Search by item name, browse waste categories or select a material identification code. |
| **Location-based Recycling** | Discover nearby collection points, inspect their reported accepted materials and open map links. |
| **Offline-first Experience** | Access bundled recycling rules, product observations, collection point data and cached results without relying on a continuous internet connection. |
| **Personal Recycling Overview** | Record recycling activity, revisit previous entries and explore the distribution of recorded materials. |
| **Bilingual Experience** | Switch between Finnish and English, with language preferences retained between sessions. |
| **Transparent Guidance** | See the source and regional applicability of the sorting guidance rather than relying on unexplained AI predictions. |

## Technology

### Edge AI — intelligence in your pocket

KeepItGreen's native recognition pipeline performs machine learning directly on the user's device when the required model resources are available. It does not depend on paid cloud AI APIs or require images to be uploaded to a third-party AI service.

| Platform | Recognition technologies |
| --- | --- |
| **iOS** | Swift, Apple Vision, Core ML, MobileCLIP-S0 and optional SigLIP2 model resources. |
| **Android** | Kotlin, bundled Google ML Kit OCR and barcode decoding, ONNX Runtime and a roughly 95.7 MB weight-only INT8-quantized SigLIP2 model. |
| **Web & Expo Go** | A dedicated Python-based SigLIP2 recognition service running on a development computer, with explicit user consent before image transfer. |

The project integrates pretrained models with its own image preprocessing, feature-vector comparison, object classifiers, OCR interpretation, validation and uncertainty-handling logic. Native model resources are integrity-checked; the Android model is bundled rather than downloaded at first use.

This architecture reduces reliance on external AI services and avoids per-recognition cloud AI API fees. It also enables private, offline native image processing where the required resources are installed. Browser and Expo Go recognition use a separate execution path rather than the native module.

[Explore the native recognition implementation](mobile/app/modules/local-vision/README.md).

### Hybrid Intelligence — beyond image recognition

KeepItGreen separates AI observations from actual recycling decisions. A neural network may suggest an object, but that prediction alone does not establish its material or the correct collection category.

The application combines recognition candidates, available product information, explicit user choices and versioned recycling rules. When information is missing or ambiguous, the system asks for clarification or returns an uncertain result instead of inventing a material or sorting destination.

```mermaid
flowchart TD
    A[Camera image] --> B[AI and OCR]
    C[Barcode] --> D[Local data and product lookup]
    E[Text search] --> F[Object and material information]
    B --> G[Observations and user confirmation when needed]
    D --> G
    F --> G
    G --> H[Recycling Engine]
    H --> I[Source-backed sorting guidance]
    I --> J[Collection point directory]
    I --> K[Personal recycling record]
```

This hybrid architecture combines the flexibility of machine learning with the traceability of deterministic, source-backed rules.

### Full-stack Architecture

A modular monorepo separates the mobile application, backend services and shared domain logic. The application and backend use the same shared contracts and recycling rules, supporting consistent behaviour across local and online processing. Automated workspace boundary checks help enforce component separation.

| Layer | Technologies & responsibilities |
| --- | --- |
| **Frontend** | React Native, Expo, TypeScript, Expo Router, React Native Web |
| **Native AI** | Swift, Kotlin, Apple Vision, Core ML, ONNX Runtime, ML Kit |
| **Machine Learning** | Google SigLIP2, MobileCLIP-S0, OCR, embedding comparison, quantized inference |
| **Backend** | Node.js, Fastify, Python, REST API |
| **Shared Engine** | TypeScript, Zod, GTIN validation, versioned API contracts, recycling rules |
| **Data Layer** | Bundled datasets, AsyncStorage, bounded caches, implemented and tested PostgreSQL schema |
| **Geospatial Processing** | Device location, OpenStreetMap collection point data, local distance calculations |
| **DevSecOps** | GitHub Actions, CodeQL, Vitest, Node.js test runner, Playwright, dependency auditing |
| **Development Tooling** | pnpm workspaces, Biome, Git and automated build validation |

```text
KierratysAppi/
├── mobile/        # UI, native modules and FI/EN localization
├── backend/       # API, product lookup, data providers and database schema
├── shared/        # Domain models, contracts and recycling engine
├── scripts/       # Development, dataset and testing tools
├── docs/          # Technical documentation
└── .github/       # CI workflows and automated security checks
```

[Read the architecture documentation](docs/architecture.md).

### Open Data, Real-world Impact

KeepItGreen combines Open Food Facts product observations and OpenStreetMap collection point data with source-backed guidance from HSY, Rinki and Palpa. The system retains provenance, regional applicability and uncertainty information rather than treating every external observation as verified fact.

Local data supports offline usage. Collection point distances are calculated on the device, without transmitting the user's GPS coordinates to the collection point directory. External product lookups and map services may still require an internet connection.

[Explore data sources, attribution and licenses](docs/data-and-licenses.md).

## Security & Privacy by Design

**Security is part of the architecture, not an afterthought.** KeepItGreen applies defense-in-depth, data minimization, explicit trust boundaries and automated security checks across the mobile application, backend and browser build. Its documented threat model draws on OWASP MASVS and platform security guidance.

### Privacy-first AI

Native image recognition is designed to keep image processing on the user's device. This reduces unnecessary transmission of potentially sensitive visual information.

- Native AI inference does not require uploads to third-party AI services.
- EXIF metadata, including embedded GPS information, is removed during image preparation.
- Collection point distances are calculated locally.
- Recycling records and opt-in search history are stored locally, with deletion controls.
- Camera and location access require user interaction and applicable permissions.
- Microphone access and background location are unnecessary.
- Browser and Expo Go image recognition require separate consent before sending an image to the project's recognition service.

Android ML Kit may independently transmit technical SDK, device or performance information to Google. Local storage is not an application-level encrypted vault and is not intended for secrets.

### Defense-in-depth: what protects the application?

| Security control | How it helps protect users and the application |
| --- | --- |
| **On-device AI** | Reduces the need to transmit images over a network. |
| **HTTPS / TLS enforcement** | Production configuration rejects insecure public HTTP connections; iOS ATS and Android cleartext restrictions are configured for release builds. |
| **Runtime schema validation** | Zod validates untrusted input and API responses before application logic consumes them. |
| **GTIN validation** | Rejects malformed barcode identifiers and invalid checksums. |
| **Rate limiting and request deadlines** | Limits resource consumption, excessive requests and abusive traffic. |
| **Content Security Policy (CSP)** | Restricts executable browser content and blocks unauthorized scripts when the generated security headers are served correctly. |
| **Origin and Host validation** | Rejects unexpected browser origins and restricts local recognition service hosts, mitigating cross-origin misuse and DNS rebinding risks. These controls are not authentication. |
| **Secure URL handling** | Restricts external links to approved HTTPS destinations and rejects unsafe URL schemes. |
| **SHA-256 integrity verification** | Checks the integrity of pinned model files and selected build resources. |
| **Bounded input and response sizes** | Restricts image dimensions, file sizes, JSON response sizes and processing workloads. |
| **Secure error handling** | Avoids exposing raw request data, images, identifiers or underlying exception details in server error logs. |
| **Request cancellation** | Suppresses stale results and prevents cancelled work from writing outdated data into local storage. |
| **Secrets management** | Keeps service credentials out of mobile bundles and public configuration. |
| **Platform sandboxing** | Uses operating-system isolation and permission boundaries on iOS and Android. |
| **Data minimization** | Limits collected information and retains only necessary recognition observations. |

### AI safety and responsible decision-making

Machine learning output is treated as an unverified observation, not an authoritative instruction. Material confirmation and source-backed rules remain separate from image classification. Unknown or conflicting data does not silently become a confident sorting answer.

### DevSecOps and measurable security improvements

| **22 → 0** | **CodeQL** | **Threat modeling** |
| :---: | :---: | :---: |
| Documented dependency audit findings before and after remediation | Automated static security analysis | Structured evaluation of threats and trust boundaries |

The documented JavaScript dependency audit previously reported 22 findings. Dependency remediation reduced the findings to zero under the same audit policy, without suppressing findings or weakening the audit requirements. The November 25, 2026 assessment also recorded zero advisories.

GitHub Actions, secret scanning, dependency audits and security regression tests support ongoing security maintenance. The project includes tests for unsafe URLs, hostile inputs, forged headers, script injection, data-size limits, cancellation and deletion of local records.

These controls and documented results provide evidence of security engineering, not a guarantee of immunity from vulnerabilities. The assessment is not an independent penetration test or OWASP MASVS certification. Final signed builds and the public hosting configuration require separate release verification.

[Security documentation & threat model](docs/security.md) · [Report a vulnerability](SECURITY.md)

## Software Quality & Engineering

KeepItGreen is designed as a maintainable, testable software system rather than a single demonstration screen. Automated validation checks application behaviour, architectural boundaries, source formatting, linting, TypeScript types and builds.

### Quality in numbers

| Quality indicator | Documented result |
| --- | ---: |
| Automated test cases passed in the November 29, 2026 validation run | **2,316** |
| Test files identified in the repository tree on November 30, 2026 | **240** |
| Expo Doctor checks in a documented earlier run | **20/20** |
| Dependency audit advisories on November 25, 2026 | **0** |

The 2,316 figure represents passing automated test cases, not users, manually tested objects or a measured AI accuracy percentage. A test file can contain multiple cases. The file count includes development-tool and native test files; it is not the number of files necessarily executed by the validation command.

### What has been tested?

| Area | Verification scope |
| --- | --- |
| **AI & Computer Vision** | Recognition integration, image preprocessing, candidate selection, uncertainty handling, readiness and cancellation. |
| **Recycling Engine** | Material rules, packaging components, regional guidance, source attribution and unsupported cases. |
| **Barcode Recognition** | GTIN formats, checksum validation, local lookup, product lookup and missing packaging information. |
| **Offline Resilience** | Network interruptions, local data, cache behaviour, fallback logic and recovery. |
| **Security & Privacy** | Input validation, unsafe URLs, hostile requests, data limits, metadata handling and deletion safeguards. |
| **Geolocation** | Location sessions, manual location selection and collection point data handling. |
| **Data Integrity** | Local persistence, database migrations, schema validation and prevention of duplicate recycling records. |
| **User Experience & Accessibility** | User selections, bilingual interface flows, error states, keyboard interaction and reduced-motion behaviour. |
| **API & Architecture** | Versioned contracts, provider response handling, integration behaviour and workspace boundaries. |

### Examples from the actual test suite

| Test scenario | Expected behaviour |
| --- | --- |
| A fork is confirmed as metal | Returns metal collection guidance. |
| A remote control is selected | Returns electronic waste (WEEE) guidance, not plastic collection. |
| A ceramic mug is selected | Does not incorrectly direct it to glass packaging collection; requests regional context. |
| A returnable beverage container is explicitly confirmed | Returns deposit return guidance. |
| A barcode has an invalid checksum | Rejects the barcode. |
| A known product has no available packaging information | Does not invent a material or sorting destination. |
| A product lookup fails because the device is offline | Uses available bundled information as a fallback. |
| A recycling record is corrected or retried | Prevents unintended duplicate records. |

These examples demonstrate how the suite tests concrete application behaviour rather than simply checking whether the application launches. The project also documents browser tests using a real SigLIP2 model and separate simulated-response scenarios. Those browser results and native-device checks are not equivalent to universal hardware or recognition accuracy validation.

### Continuous Integration

GitHub Actions automates validation and security checks. Node.js tests and Vitest cover code and integration behaviour; Playwright supports reproducible browser scenarios. CodeQL and dependency auditing complement functional testing.

```bash
# Full validation: boundaries, formatting, lint, types, tests and builds
pnpm validate

# Automated tests only
pnpm test

# Coverage reports for supported workspace packages
pnpm test:coverage

# Dependency security audit
pnpm security:audit
```

[Testing evidence and known limitations](docs/testing.md) · [Recycling engine tests](shared/recycling-engine/src/__tests__/object-sorting.test.ts) · [Barcode validation tests](shared/domain/src/__tests__/gtin.test.ts)

## Try KeepItGreen

The easiest way to explore the assessment version is in a desktop browser. No physical phone, camera or paid AI API is required for the guided demonstration.

**Requirements:** Node.js 24, pnpm 11.16.0 and Python 3.12 for the image recognition service.

From the repository root:

```bash
pnpm install --frozen-lockfile
```

Choose a development environment:

| Environment | Getting started |
| --- | --- |
| **Browser** | Follow the [macOS and Windows setup instructions](docs/setup.md) to prepare the recognition service, then run `pnpm dev:web:recognition`. |
| **Expo Go** | Run `pnpm dev:expo-go`. Recognition service configuration is described in the setup guide. |
| **Backend** | Run `pnpm dev:backend` to start the optional product lookup API. |
| **Native iOS / Android** | Follow the [native recognition documentation](mobile/app/modules/local-vision/README.md) for native builds and model requirements. |

### Three-step demo

1. **Barcode recognition:** Enter `6408430310708` and explore the separate sorting instructions for the Oivariini spread container, lid and foil.
2. **AI recognition:** Select the bundled [spoon test image](mobile/app/modules/local-vision/android/src/androidTest/assets/parity/commons-2-clean.jpg), consent to local service processing in the browser, confirm the spoon and select metal.
3. **Recycling overview:** Mark the item as recycled and open the personal overview to see the saved record.

[Full browser demonstration guide](docs/setup.md#esittele-selaimessa).

## Project Status & Release Readiness

KeepItGreen is currently a development and assessment-stage application. A development-signed iOS build has been installed and launched without Metro, and documented validation includes browser and emulator testing. Physical Samsung testing, complete native acceptance testing and general recognition accuracy evaluation remain open. Certain iOS recognition resources require separate preparation and are not included in a clean checkout.

The PostgreSQL schema and migrations are implemented and tested, but the current API uses a bounded in-process cache rather than a deployed production database. App Store and Google Play approval has not been obtained. Production hosting and final signed release security checks remain separate steps.

[Release readiness checklist](mobile/store/submission.md) · [Latest documented test results](docs/testing.md)

## Documentation

| Document | Contents |
| --- | --- |
| [Getting Started](docs/setup.md) | Installation, development environment and demo |
| [Architecture](docs/architecture.md) | Component responsibilities and design decisions |
| [Native AI](mobile/app/modules/local-vision/README.md) | Local recognition and model resources |
| [Mobile](mobile/README.md) | Mobile application and user interface |
| [Backend](backend/README.md) | API, services and database schema |
| [Shared Engine](shared/README.md) | Domain models, contracts and recycling logic |
| [Testing](docs/testing.md) | Test results and outstanding verification |
| [Security](docs/security.md) | Threat model, security controls and limitations |
| [Data & Licenses](docs/data-and-licenses.md) | Datasets, models and attribution |
| [Store Submission](mobile/store/submission.md) | App store release readiness |

---

<div align="center">

**KeepItGreen — Intelligent technology for everyday sustainability.**

*Small actions. Smarter choices. A greener tomorrow.*

</div>
