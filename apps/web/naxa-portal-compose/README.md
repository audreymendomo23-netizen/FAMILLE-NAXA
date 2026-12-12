# NAXA Portal Compose Web Alpha
Isolated branch from a64f267eb. Actual Kotlin/Wasm Compose UI, Material 3 Expressive and Navigation 3 alpha, not HTML encapsulation. Existing production remains untouched. Catalogue: 16 apps / 5 ecosystems.

Build from repository checkout (JDK 21, Gradle 8.14.3, Node 22, Python 3):
```sh
cd apps/web/naxa-portal
npm install --no-audit --no-fund
npm run build
cd ../naxa-portal-compose
python3 tools/import_baseline.py
gradle --no-daemon wasmJsBrowserDistribution
python3 tools/package_routes.py
gradle --no-daemon wasmJsBrowserTest
```
The importer extracts typed content and internal links and copies versioned media from the qualified source. The runtime does not embed legacy markup. Generated Kotlin and media are build inputs, not committed duplicates. Route packaging creates preview-only HTML entry shells; not an SEO or accessibility acceptance proof. No publishing or livechat activation.
Open: compilation and browser verification, real interaction parity (including tariffs, support and careers), authentic AGRICOLTE media, final visual review, accessibility, performance, SEO, release approvals, and hosted preview. Do not advertise a commercial release.
