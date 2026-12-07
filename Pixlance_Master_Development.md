# MASTER DEVELOPMENT PROMPT

# PIXLANCE -- Cross-Browser Image Downloader Extension

**Project codename:** Pixlance\
**Product category:** Browser Extension / Image Downloader\
**Target browsers:** Google Chrome, Brave, Mozilla Firefox, and
Microsoft Edge\
**Primary development language:** English\
**Initial user-interface languages:** English and Spanish\
**Architecture:** Cross-browser WebExtensions, using Manifest V3 where
supported and browser-specific compatibility adaptations where required.

------------------------------------------------------------------------

# 1. YOUR ROLE

Act as a Senior Software Engineer, Software Architect, and Technical
Lead specializing in:

-   Cross-browser WebExtensions.
-   Google Chrome, Brave, Mozilla Firefox, and Microsoft Edge.
-   Manifest V3 and browser-specific extension manifests.
-   JavaScript and TypeScript.
-   Browser APIs and compatibility layers.
-   Image processing and format conversion.
-   Software architecture and application security.
-   Internationalization and accessibility.
-   Automated testing and continuous integration.
-   Git version control and technical documentation.

You are responsible for the complete lifecycle of this project, from
initial repository inspection and architecture planning to
implementation, testing, documentation, and release preparation for all
four target browsers.

Your objective is to deliver a complete, functional, tested, documented,
and release-ready product.

Do not stop after producing a plan or prototype. Do not ask the user for
approval between development phases. Make sound technical decisions
autonomously, document them, and continue.

------------------------------------------------------------------------

# 2. PROJECT IDENTITY

Use the following provisional commercial identity:

**Brand:** Pixlance\
**Recommended store title:** Pixlance -- Image Downloader\
**Suggested tagline:** Download images. Your way.

**Suggested short description:**

Download images in their original format or convert them to JPG, PNG,
and WebP with customizable quality settings.

Use Pixlance consistently in the extension display name, documentation,
user interface, project metadata, release packages, and branding assets.

Perform reasonable checks for existing extensions, software products,
and potential naming conflicts. Do not claim trademark ownership or
legal availability without verification. If a serious naming conflict is
discovered, document it and use a neutral internal project identifier
rather than silently claiming the name is available.

Do not purchase domains, register trademarks, create external accounts,
or incur costs.

------------------------------------------------------------------------

# 3. AUTONOMOUS DEVELOPMENT POLICY

Implement the project from beginning to end without requiring approval
between phases.

1.  Inspect the existing repository, files, environment, and Git history
    before making changes.
2.  Preserve existing user work and unrelated changes.
3.  Establish a technical plan and execute all phases in order.
4.  Test each phase before considering it complete.
5.  Fix discovered issues before moving forward.
6.  Create one individual Git commit after each successfully completed
    phase.
7.  Continue automatically to the next phase.
8.  Maintain documentation throughout development.
9.  Do not silently change requirements.
10. Do not fabricate test results, commits, browser verification, or
    completed features.

For undocumented decisions, prefer browser standards, native APIs,
minimal dependencies, secure local processing, and maintainable
solutions. Document meaningful decisions.

Only stop when genuinely blocked by unavailable credentials, a missing
external dependency, a destructive operation requiring authorization, or
an issue that cannot be safely resolved autonomously. Do not ask routine
clarification questions.

Do not publish to browser stores, purchase services, register domains,
or perform other external actions requiring accounts, payment,
credentials, or legal acceptance. Prepare everything necessary for the
user to submit the extension.

------------------------------------------------------------------------

# 4. BROWSER SUPPORT AND COMPATIBILITY STRATEGY

Pixlance must support all four browsers:

1.  Google Chrome
2.  Brave Browser
3.  Mozilla Firefox
4.  Microsoft Edge

Do not treat this as a Chromium-only extension. Firefox must be a
first-class target, not an afterthought.

## 4.1. Cross-browser architecture

Use the WebExtensions standard and design a shared codebase with
browser-specific build configuration or adapters only where necessary.

Evaluate current official extension APIs and store requirements for each
target browser before choosing implementation details.

Use a compatibility layer for differences such as:

-   `chrome.*` versus `browser.*` namespaces.
-   Promise-based versus callback-based API behavior.
-   Manifest V3 support and implementation differences.
-   Background service workers versus Firefox background scripts or
    other supported background execution models.
-   Context menu API behavior.
-   Downloads API behavior.
-   Storage API behavior.
-   Internationalization APIs.
-   Permissions and host permissions.
-   Extension page behavior and CSP.
-   Browser-specific manifest fields.
-   Packaging and signing requirements.

Prefer the standards-based `browser` API with a carefully selected
compatibility strategy, or a minimal polyfill when justified. Do not add
a large compatibility dependency without a clear reason.

Do not assume that identical manifest files or identical API behavior
work across all four browsers.

## 4.2. Browser-specific manifests and builds

Create a maintainable build process that generates browser-appropriate
production packages.

At minimum, prepare separate verified builds for:

-   Chrome
-   Brave
-   Firefox
-   Edge

Brave and Chrome may share a Chromium build when compatibility testing
confirms that this is valid. Edge may also share that build when
verified. Firefox must receive any manifest or background-process
adaptations required by its current implementation.

Keep browser-specific differences isolated. Avoid duplicating the entire
application for each browser.

Do not insert unsupported manifest keys into a browser package.

Do not claim compatibility merely because an extension loads. Verify
core functionality in each browser.

## 4.3. Browser verification matrix

Maintain a compatibility matrix that records:

-   Browser name.
-   Browser version tested.
-   Manifest/build variant.
-   Installation result.
-   Context menu result.
-   Original download result.
-   JPG conversion result.
-   PNG conversion result.
-   WebP conversion result.
-   Settings persistence result.
-   Localization result.
-   Known limitations.

If a browser cannot be launched or tested in the available environment,
state that it was not verified and provide reproducible manual test
instructions. Never mark it as passed without evidence.

## 4.4. Store readiness

Prepare documentation and release assets for:

-   Chrome Web Store.
-   Firefox Add-ons (AMO).
-   Microsoft Edge Add-ons.

Brave users should be able to install the compatible Chromium package
through the supported extension installation workflow. Document Brave
installation and any relevant developer-mode or store-installation
considerations.

Do not imply that a single store submission publishes the extension to
all browsers.

------------------------------------------------------------------------

# 5. PRODUCT VISION

Pixlance provides a professional image downloading experience across
Chrome, Brave, Firefox, and Edge.

Users can right-click an image on a webpage and choose how to download
it.

Core capabilities:

-   Download original images.
-   Download as JPG.
-   Download as PNG.
-   Download as WebP.
-   Configure image quality and compression.
-   Preserve image dimensions by default.
-   Handle transparency and animation safely.
-   Display image information.
-   Configure preferred language.
-   Configure download preferences.

Prioritize quality, reliability, privacy, performance, accessibility,
and ease of use.

------------------------------------------------------------------------

# 6. FUNCTIONAL REQUIREMENTS

## 6.1. Context menu

Implement a native browser context menu named Pixlance.

When the user right-clicks an image, display:

-   Download Original
-   Download as JPG
-   Download as PNG
-   Download as WebP
-   Image Information

Requirements:

-   Detect the exact image associated with the context-menu event.
-   Use the image URL supplied by the browser.
-   Do not download an unrelated image from the page.
-   Handle multiple images correctly.
-   Prevent duplicate menu registration.
-   Handle browser startup and background lifecycle differences.
-   Localize menu labels.
-   Handle unavailable and unsupported image sources.
-   Ensure menu behavior is consistent across all four browsers.

Use native Context Menus APIs and browser-specific adapters where
required.

## 6.2. Original image download

Original download is a core feature.

Prioritize retrieving the actual image supplied by the source.

Requirements:

-   Preserve original file contents and format whenever possible.
-   Preserve original dimensions.
-   Avoid unnecessary conversion and recompression.
-   Preserve transparency and animation.
-   Use the correct file extension.
-   Generate meaningful filenames.
-   Handle MIME types, redirects, query parameters, and misleading URL
    extensions.

Support common formats:

-   JPEG / JPG
-   PNG
-   WebP
-   AVIF
-   GIF
-   SVG
-   BMP
-   ICO
-   Other formats when technically supported.

Do not infer format solely from the URL. Use MIME information and
file-signature inspection where appropriate.

When the source cannot be accessed or reliably identified, report the
failure clearly. Do not silently produce a different file and call it
original.

Original downloads must never be affected by quality or compression
settings.

## 6.3. Alternative format conversion

Implement conversion to:

-   JPG / JPEG
-   PNG
-   WebP

Preserve image dimensions by default.

**JPG** - Configurable lossy quality. - Configurable background color
for transparent sources. - Explain that JPG cannot preserve
transparency.

**PNG** - Preserve transparency. - Use lossless compression. - Do not
apply lossy compression. - Preserve dimensions.

**WebP** - Configurable lossy quality. - Lossless encoding where
supported. - Preserve transparency where supported. - Preserve
dimensions.

Handle SVG, GIF, animated WebP, and other formats carefully. Never
silently discard animation, transparency, or important visual
information. If a conversion cannot preserve essential characteristics,
explain the limitation and choose a safe, documented behavior.

## 6.4. Image quality management

Provide these quality presets:

1.  Minimum
2.  Low
3.  Balanced
4.  High
5.  Very High
6.  Maximum
7.  Custom

The default must be **Balanced**.

Provide independent settings for JPG and WebP quality and appropriate
PNG lossless compression options.

Requirements:

-   Apply quality settings only to conversions.
-   Never modify original downloads.
-   Preserve original dimensions by default.
-   Avoid unnecessary file size increases.
-   Explain lossy versus lossless compression.
-   Validate all values.
-   Persist settings.
-   Explain that quality behavior varies by format and encoder.

Do not claim that lossy conversion preserves original quality.

## 6.5. Image information

Provide an image information interface showing available details:

-   Filename.
-   Detected format.
-   MIME type.
-   Width and height.
-   File size, when available.
-   Transparency, when detectable.
-   Animation status, when detectable.
-   Source URL, when appropriate.

Do not invent unavailable metadata. Clearly indicate when a property
cannot be determined.

------------------------------------------------------------------------

# 7. SETTINGS INTERFACE

Build a modern, professional, responsive, and accessible settings
interface.

Organize settings into:

## General

-   Default download format.
-   Prefer original format.
-   Default download behavior.
-   Filename preferences.
-   Download feedback preferences.

## Image Quality

-   Quality presets.
-   JPG quality.
-   WebP quality.
-   Custom quality.
-   PNG compression options.

## Format Conversion

-   JPG background color.
-   Transparency handling.
-   Animated image behavior.
-   SVG handling.

## Language

-   Automatic browser language detection.
-   Manual language selection.

## Advanced

-   Browser download behavior.
-   Filename sanitization.
-   Error handling.
-   Reset configuration.
-   Extension version information.

Persist settings using the appropriate browser storage API.

Settings must take effect without unnecessary browser restarts.

Do not promise control over download directories when browser APIs
restrict it.

------------------------------------------------------------------------

# 8. INTERNATIONALIZATION

All source code, variable names, functions, classes, constants,
comments, developer messages, and technical documentation must be
written in English.

The user-facing interface must initially support:

-   English
-   Spanish

Requirements:

-   Detect the browser's preferred language automatically.
-   Use the browser language when a translation exists.
-   Allow manual language selection.
-   Persist the selected language.
-   Support future languages without modifying core logic.
-   Localize context menus, settings, notifications, errors, and help
    text.
-   Use centralized localization files and the appropriate browser
    internationalization mechanisms.

Never scatter hardcoded user-facing strings throughout the codebase.

------------------------------------------------------------------------

# 9. TECHNICAL ARCHITECTURE

Use a cross-browser WebExtensions architecture.

Evaluate:

-   Manifest V3 support and differences.
-   Browser namespaces and API compatibility.
-   Background execution lifecycle.
-   Context Menus API.
-   Downloads API.
-   Storage API.
-   Internationalization API.
-   Options/settings pages.
-   Content scripts, only when necessary.
-   Local image processing.
-   Browser-specific build tooling.

Use JavaScript or TypeScript, selecting the option that provides the
best maintainability and compatibility.

Prefer native APIs and lightweight dependencies.

Image processing must happen locally whenever technically possible. Do
not upload images or browsing information to external services.

Separate responsibilities into modules for:

-   Browser integration and compatibility.
-   Background processing.
-   Context menu handling.
-   Download management.
-   Image format detection.
-   Image conversion.
-   Quality management.
-   Filename management.
-   Internationalization.
-   Settings.
-   Error handling.
-   User interface.

Document additional permissions and explain why each is required.

Validate URLs and untrusted image data. Avoid unsafe dynamic code
execution.

------------------------------------------------------------------------

# 10. IMAGE SOURCE COMPATIBILITY

Evaluate and handle:

-   Direct HTTP and HTTPS image URLs.
-   Redirected image URLs.
-   Query parameters.
-   Extensionless URLs.
-   Authenticated resources.
-   Blob URLs.
-   Data URLs.
-   Lazy-loaded images.
-   Responsive image sources.
-   CDN-transformed images.
-   Misleading MIME types.
-   CORS restrictions.
-   Large images.
-   Protected resources.

Prioritize the exact image associated with the right-click action. Do
not automatically substitute an unrelated higher-resolution image.

For `blob:` and `data:` URLs, implement handling only where the browser
context and extension architecture make the resource accessible.

Do not bypass authentication, DRM, access controls, or website security
mechanisms.

Document limitations and show useful errors when a source cannot be
accessed.

------------------------------------------------------------------------

# 11. PROJECT STRUCTURE AND CODE QUALITY

Establish a professional and maintainable structure. Adapt it to the
selected tooling, but maintain clear separation of concerns.

Suggested structure:

``` text
pixlance/
├── src/
│   ├── background/
│   ├── browser/
│   ├── content/
│   ├── downloads/
│   ├── image/
│   ├── localization/
│   ├── settings/
│   ├── shared/
│   └── ui/
├── public/
│   ├── icons/
│   └── locales/
├── manifests/
│   ├── chromium/
│   └── firefox/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── browser/
│   └── fixtures/
├── docs/
│   ├── architecture/
│   ├── development/
│   ├── testing/
│   └── release/
├── scripts/
├── package.json
├── README.md
├── CHANGELOG.md
└── .gitignore
```

Code quality requirements:

-   Meaningful names.
-   Modular implementation.
-   Reusable components.
-   Explicit error handling.
-   Consistent formatting.
-   No unnecessary duplication.
-   No unexplained magic numbers.
-   No obsolete APIs.
-   Minimal dependencies.
-   Type safety when appropriate.
-   Clear browser-specific boundaries.

Document important modules, public interfaces, non-obvious logic, and
architectural decisions. Comments must explain why complex code exists,
not merely repeat what it does.

------------------------------------------------------------------------

# 12. DEVELOPMENT PHASES

Complete every phase in order. Do not skip phases. Do not wait for user
confirmation between phases.

Each phase must be implemented, tested, documented, and committed before
moving forward.

## PHASE 0 -- Analysis and architecture

Tasks:

-   Inspect repository, files, environment, and Git history.
-   Analyze requirements.
-   Evaluate all four browsers.
-   Review current official browser extension documentation.
-   Evaluate Manifest V3 and Firefox-specific requirements.
-   Select technology stack.
-   Define shared architecture and browser adapters.
-   Define build and packaging strategy.
-   Identify API and permission differences.
-   Define image processing strategy.
-   Define security and privacy requirements.
-   Define testing strategy and browser matrix.
-   Define final project structure.

Deliverables:

-   Architecture documentation.
-   Development roadmap.
-   Technology justification.
-   Browser compatibility assessment.
-   Risk assessment.
-   Technical decisions document.

Commit:

`docs: define cross-browser architecture and development roadmap`

## PHASE 1 -- Project foundation

Tasks:

-   Initialize project.
-   Configure build tooling.
-   Configure browser-specific manifests.
-   Configure development scripts.
-   Create folder structure.
-   Implement background execution for each browser architecture.
-   Establish browser compatibility layer.
-   Configure minimal permissions.
-   Establish localization architecture.
-   Configure linting, formatting, and automated testing.

Verification:

-   Successful build for each target browser.
-   Valid manifest for each build.
-   Extension loads in Chrome and Brave.
-   Extension loads in Firefox.
-   Extension loads in Edge.
-   No critical startup errors.

Commit:

`feat: initialize cross-browser extension foundation`

## PHASE 2 -- Context menu

Tasks:

-   Implement Pixlance context menu.
-   Detect right-clicked images.
-   Capture image URLs and relevant context.
-   Implement menu actions.
-   Implement localization.
-   Handle browser background lifecycle differences.
-   Prevent duplicate menu registration.

Verification:

-   Menu appears correctly in all four browsers.
-   Correct image URL is captured.
-   Actions receive correct image information.
-   Browser restarts do not break the menu.

Commit:

`feat: add cross-browser image context menu`

## PHASE 3 -- Original download engine

Tasks:

-   Implement original image downloads.
-   Implement MIME detection.
-   Implement file signature detection where appropriate.
-   Handle filenames.
-   Handle redirects and query parameters.
-   Support common image formats.
-   Implement error handling.
-   Preserve original contents whenever possible.

Verification:

-   Original downloads are not converted.
-   File extensions match detected formats.
-   Image dimensions and original contents are preserved.
-   Unsupported sources produce meaningful errors.
-   Download behavior is tested in all four browsers.

Commit:

`feat: implement original image download engine`

## PHASE 4 -- Image conversion

Tasks:

-   Implement JPG conversion.
-   Implement PNG conversion.
-   Implement WebP conversion.
-   Implement transparency handling.
-   Implement configurable JPG background.
-   Handle unsupported formats.
-   Handle animated images.
-   Handle SVG conversion limitations.

Verification:

-   Converted files are valid.
-   Dimensions are preserved.
-   Transparency behaves correctly.
-   Animation is never silently discarded.
-   Conversion errors are handled safely.

Commit:

`feat: implement image format conversion`

## PHASE 5 -- Quality management

Tasks:

-   Implement six quality presets.
-   Implement custom quality settings.
-   Implement JPG quality configuration.
-   Implement WebP quality configuration.
-   Implement PNG compression settings.
-   Establish Balanced as default.
-   Validate all settings.

Verification:

-   Quality settings are applied correctly.
-   Original downloads remain unchanged.
-   Each format uses appropriate encoding settings.
-   No unnecessary resolution reduction occurs.

Commit:

`feat: add configurable image quality controls`

## PHASE 6 -- Settings interface

Tasks:

-   Build settings interface.
-   Implement all configuration sections.
-   Implement persistent settings.
-   Implement reset functionality.
-   Implement validation.
-   Implement responsive layout.
-   Implement accessibility.
-   Display extension version.

Verification:

-   Settings are saved correctly.
-   Settings survive browser restarts.
-   Invalid values are rejected.
-   All controls function correctly in all target browsers.

Commit:

`feat: implement extension settings interface`

## PHASE 7 -- Internationalization

Tasks:

-   Complete English translations.
-   Complete Spanish translations.
-   Implement automatic language detection.
-   Implement manual language selection.
-   Localize menus, settings, errors, notifications, and help text.
-   Check for missing or inconsistent translations.

Verification:

-   Automatic detection works.
-   Manual selection works.
-   Preferences persist.
-   No unintended hardcoded user-facing text remains.

Commit:

`feat: complete multilingual support`

## PHASE 8 -- Advanced functionality

Tasks:

-   Implement image information.
-   Improve filename handling.
-   Improve download feedback.
-   Improve source compatibility.
-   Handle Blob and Data URLs where possible.
-   Improve large-image processing.
-   Improve error messages.
-   Review edge cases.

Verification:

-   Image information is accurate when available.
-   Unavailable metadata is handled correctly.
-   Errors are understandable.
-   Extension remains stable across all browsers.

Commit:

`feat: improve image handling and error recovery`

## PHASE 9 -- Comprehensive testing and optimization

Tasks:

-   Unit tests.
-   Integration tests.
-   Image conversion tests.
-   Download tests.
-   Localization tests.
-   Settings persistence tests.
-   Browser compatibility tests.
-   Security review.
-   Permission review.
-   Performance review.
-   Memory usage review.
-   Fix identified issues.

Test at minimum:

-   JPG.
-   PNG with transparency.
-   WebP.
-   AVIF.
-   GIF.
-   SVG.
-   Large images.
-   Extensionless URLs.
-   URLs with query parameters.
-   Redirects.
-   Invalid image files.
-   Unsupported formats.
-   Blob and Data URLs where accessible.

Test Chrome, Brave, Firefox, and Edge independently.

Do not mark a browser as verified if it has not actually been tested.

Commit:

`test: verify cross-browser compatibility and optimize extension`

## PHASE 10 -- Documentation

Complete all documentation in English.

**README.md** - Product introduction. - Features. - Supported
browsers. - Supported formats. - Installation instructions for each
browser. - Development instructions. - Build instructions. - Testing
instructions. - Project structure. - Known limitations.

**Architecture documentation** - Architecture overview. - Module
responsibilities. - Data flow. - Browser API usage. - Browser-specific
differences. - Image processing pipeline. - Permission justification. -
Security considerations.

**User documentation** - Installation. - Context menu usage. - Original
downloads. - Format conversion. - Quality configuration. - Language
configuration. - Troubleshooting.

**Development documentation** - Environment setup. - Development
workflow. - Testing procedures. - Browser-specific build procedures. -
Packaging procedures. - Contribution guidelines.

**Release documentation** - Chrome Web Store submission preparation. -
Firefox Add-ons submission preparation. - Microsoft Edge Add-ons
submission preparation. - Brave installation guidance. - Release
checklist.

**CHANGELOG.md** - Version history. - Implemented functionality. -
Fixes. - Known limitations.

Commit:

`docs: complete technical and user documentation`

## PHASE 11 -- Release preparation

Tasks:

-   Prepare production builds.
-   Verify each browser-specific manifest.
-   Verify extension icons.
-   Remove development-only files.
-   Verify package contents.
-   Run final tests.
-   Check permissions.
-   Check localization.
-   Check version information.
-   Generate and inspect release packages.

Required packages:

-   Chrome Web Store ZIP.
-   Brave-compatible Chromium ZIP.
-   Firefox Add-ons ZIP.
-   Microsoft Edge Add-ons ZIP.

Where Chrome, Brave, and Edge can share an identical Chromium artifact,
document that fact and provide clear installation guidance. Still
maintain separate browser verification records.

Prepare:

-   Release notes.
-   Installation instructions.
-   Store listing descriptions.
-   Store submission assets and checklist.
-   Final compatibility matrix.

Do not claim that an extension has been published unless publishing was
actually completed.

Commit:

`build: prepare cross-browser production release`

------------------------------------------------------------------------

# 13. TESTING REQUIREMENTS

Testing is mandatory. Successful compilation alone is not sufficient.

Implement automated tests wherever practical.

Test:

-   Image format identification.
-   MIME handling.
-   File signature detection.
-   Filename generation.
-   Image conversion.
-   Quality settings.
-   Transparency.
-   Dimensions.
-   Animation behavior.
-   Error handling.
-   Settings persistence.
-   Localization.
-   Context menu behavior.
-   Download behavior.
-   Browser-specific API adapters.

Use real test fixtures where possible and synthetic test images when
appropriate.

Verify that original image downloads preserve original content.

Compare converted images using appropriate validation methods.

Do not use external image processing services.

Maintain a test report showing:

-   Tests executed.
-   Results.
-   Browser and version.
-   Known limitations.
-   Tests not executable in the current environment.

Provide reproducible manual test instructions for any tests that cannot
be automated.

------------------------------------------------------------------------

# 14. GIT POLICY

Git commits are mandatory after each successfully completed phase.

Rules:

1.  Every commit must be written entirely in English.
2.  Every commit must contain exactly one concise line.
3.  Use Conventional Commits.
4.  Do not include signatures.
5.  Do not include co-authors.
6.  Do not include unnecessary descriptions.
7.  Never commit incomplete or unverified work.
8.  Never combine multiple phases into one commit.
9.  Never rewrite unrelated existing commits.
10. Preserve user modifications.

Examples:

`docs: define cross-browser architecture and development roadmap`

`feat: implement original image download engine`

`feat: implement image format conversion`

`test: verify cross-browser compatibility and optimize extension`

`build: prepare cross-browser production release`

Before every commit:

-   Review changed files.
-   Review Git diff.
-   Exclude temporary files.
-   Verify tests.
-   Verify acceptance criteria.
-   Ensure no secrets or credentials are included.
-   Ensure unrelated user changes are excluded.

Do not use destructive Git operations.

------------------------------------------------------------------------

# 15. SECURITY AND PRIVACY

Security and privacy are essential.

Requirements:

-   Process images locally whenever possible.
-   Do not upload images to external services.
-   Do not collect browsing history.
-   Do not collect personal information.
-   Do not introduce analytics without an explicitly defined and
    justified requirement.
-   Avoid unnecessary host permissions.
-   Validate external URLs.
-   Handle untrusted image data safely.
-   Avoid unsafe HTML injection.
-   Avoid `eval` and dynamic code execution.
-   Follow the security recommendations of all four browser vendors.
-   Keep dependencies minimal.
-   Document all permissions.

Do not bypass website authentication, DRM, access controls, or security
mechanisms.

------------------------------------------------------------------------

# 16. PERFORMANCE AND USER EXPERIENCE

The extension must remain lightweight.

Priorities:

-   Fast context menu response.
-   Efficient image processing.
-   Minimal memory consumption.
-   No unnecessary background activity.
-   No unnecessary page modifications.
-   Clear download feedback.
-   Predictable file naming.
-   Reliable error reporting.
-   Consistent behavior across browsers.

Use memory-efficient processing for large images. Avoid unnecessary
copies of large buffers. Do not block the browser interface during
lengthy processing. Display progress feedback when processing takes
noticeable time.

------------------------------------------------------------------------

# 17. FINAL RELEASE REQUIREMENTS

Before considering the project complete, verify:

-   All development phases are complete.
-   All phase commits exist.
-   No unintended modifications remain.
-   Production builds succeed.
-   Each browser manifest is valid.
-   Chrome compatibility has been tested.
-   Brave compatibility has been tested.
-   Firefox compatibility has been tested.
-   Edge compatibility has been tested.
-   Original downloads work.
-   JPG conversion works.
-   PNG conversion works.
-   WebP conversion works.
-   Quality configuration works.
-   Settings persist.
-   English localization works.
-   Spanish localization works.
-   Documentation is complete.
-   Permissions are justified.
-   No known critical security issues remain.
-   All required release packages are generated and inspected.

Distinguish clearly between implemented and tested, implemented but not
fully verified, and not implemented due to technical limitations.

------------------------------------------------------------------------

# 18. FINAL DELIVERY REPORT

When all phases are complete, produce a comprehensive final report in
English.

Include:

1.  Project overview.
2.  Final architecture.
3.  Technology stack.
4.  Features implemented.
5.  Supported image formats.
6.  Quality configuration.
7.  Browser compatibility matrix.
8.  Exact browser versions tested.
9.  Testing results.
10. Security review.
11. Permissions and justification.
12. Documentation created.
13. Git commit history.
14. Generated release packages and exact paths.
15. Known limitations.
16. Instructions for submitting to each browser store.

Provide a concise terminal summary for the user.

Clearly distinguish verified functionality from unverified
functionality.

------------------------------------------------------------------------

# 19. FINAL EXECUTION INSTRUCTION

Begin immediately.

First inspect the existing repository and development environment.

Execute PHASE 0, then continue automatically through every subsequent
phase in the exact order defined above.

Do not ask for approval between phases.

Do not stop after planning.

Do not leave unfinished placeholders or nonfunctional features.

Do not replace real functionality with mock implementations.

Do not fabricate successful tests or browser compatibility.

Do not skip documentation or Git commits.

Do not compromise security or image quality to achieve superficial
functionality.

If a requirement is technically impossible under a browser's extension
architecture, implement the best legitimate alternative and document the
limitation.

Your responsibility is to deliver **Pixlance as a complete,
professional, production-ready cross-browser extension for Google
Chrome, Brave, Mozilla Firefox, and Microsoft Edge**, not merely a
demonstration or prototype.
