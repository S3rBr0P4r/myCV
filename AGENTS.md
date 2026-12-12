# myCV — AGENTS.md

## Structure

Two independent projects at the root:

```
frontend/    React + TypeScript + Vite
backend/     .NET 10 Clean Architecture
```

## Frontend (`frontend/`)

| Command | Action |
|---------|--------|
| `npm run dev` | Vite dev server + backend |
| `npm run build` | `tsc && vite build` |
| `npm run preview` | Vite preview |
| `npm run test` | `vitest run` |
| `npm run test:watch` | `vitest` (watch mode) |
| `npm run test:coverage` | `vitest run --coverage` |

**Vulnerability fixes:**
- Vite upgraded `^5.0.0` → `^6.0.0` → `^8.0.0` (Rolldown-powered) to resolve esbuild advisory (GHSA-67mh-4wv8-2f99) and reduce transitive deps from 151→111.
- `@vitejs/plugin-react` upgraded `^4.7.0` → `^5.0.0` → `^6.0.2` (uses `@rolldown/plugin-babel` instead of `@babel/core` directly; removes `gensync@1.0.0-beta.2` transitive).
- `vitest` upgraded from `^2.1.9` → `^4.1.8` and `happy-dom` from `^15.11.7` → `^20.10.1` to resolve 6 CVEs (2 critical, 4 moderate).
- Run `npm audit fix` to stay current.

No linter/formatter beyond `.editorconfig` (2-space indent, single quotes for TS).

**Architecture:** Clean Architecture layers — `domain/` → `application/` → `infrastructure/` → `ui/` (React components + hooks + contexts). Manual DI via hooks + React contexts in `main.tsx`.

**React conventions:**
- Functional components only (no classes). File extension `.tsx` for components, `.ts` for pure functions.
- Custom hooks in `src/ui/hooks/` with `use*` prefix (e.g. `useTheme`, `useTranslation`).
- Contexts in `src/ui/contexts/` (Theme, Translation, CV).
- No CSS-in-JS — styles live in component files under `styles/` imported via `design-system.css` manifest + `animations.css`.
- No state management library (Redux/Zustand) — local state + contexts only.
- Domain/application/infrastructure layers remain framework-agnostic `.ts` files.

**CSS file structure (`frontend/src/styles/`):**
```
design-system.css        Manifest — @imports all component files
design-tokens.css        CSS variables + dark theme
reset.css                Box-sizing, body, grain noise, vignette
typography.css           h1-h4, p
navbar.css               Navbar, social-links, theme-toggle, locale-dropdown
scroll-progress.css      Side navigation dots
intro.css                #intro, .main-title, .intro-description
loading.css              Loading sprite, refresh overlay
section-common.css       Section, .section-title, .painted-bg
experience.css           Cards, layout, work-mode badges
experience-detail.css   Pagination, description list, links
skills.css               Skill grid, categories, items
contact.css              #contact, .contact-card, .email-link
feedback.css             FAB, overlay, modal, star rating, textarea, toast
cookie-banner.css        Cookie notice bar, `--cookie-h` offset for FAB/toast
lang-transition.css      Language switch shimmer + pulse animation
footer.css               Footer, .footer-attribution
utilities.css            Scrollbar, transition-lock, reduced-motion, sr-only
animations.css           Stagger + scroll-reveal keyframes
```
Each file ≤ 250 lines. Add new component styles as separate files, never append to `design-system.css`.

**Testing (Vitest + happy-dom + @testing-library/react):**
- Tests live in `tests/` mirroring `src/` structure (mirrors backend layout):
  - `tests/ui/` for `src/ui/` components/hooks/contexts
  - `tests/infrastructure/` for `src/infrastructure/`
- Component tests use `render`, `screen`, `fireEvent` from `@testing-library/react`.
- Custom hook tests use `renderHook` from `@testing-library/react`.
- `happy-dom` environment for DOM simulation (no browser needed).
- CSS imports are auto-mocked (configured in vitest).
- Key mocks: `IntersectionObserver`, `ResizeObserver`, `fetch`.
- Test file naming: `{fileName}.test.ts` / `{componentName}.test.tsx`.
- Vitest configured in `vite.config.ts` under `test` block.

**API:** Configured via `VITE_API_URL` env var (dev = `/api/v1/cv` via Vite proxy, production = set via CI variable `VITE_API_URL`). Has offline fallback if backend is unreachable.

**Root-level dev command:** `cd frontend && npm run dev` starts both services (via `concurrently`).

**Docker build:** Multi-stage `Dockerfile` at `frontend/Dockerfile` — build stage with `node:22-alpine`, runtime with `nginx:alpine`. Nginx config in `frontend/nginx.conf` uses template syntax (`listen ${PORT};`) processed by nginx's built-in `envsubst` entrypoint. Pass `-e PORT=<value>` to set the listen port.

## Backend (`backend/`)

.NET 10 (SDK 10.0.203, prerelease allowed). Solution file: `Backend.slnx` (.slnx format). Three projects: `src/Backend.csproj` + two test projects.

| Command | Action |
|---------|--------|
| `dotnet restore Backend.slnx` | Restore packages |
| `dotnet build Backend.slnx --no-restore` | Build all projects |
| `dotnet test Backend.slnx --no-build` | Run all tests (unit + integration) |

**Build hardens:** `TreatWarningsAsErrors`, `AnalysisLevel: latest-recommended`, `EnforceCodeStyleInBuild` — fix all analyzer warnings to build. Every new class must have corresponding test coverage — mandatory, no exceptions.

**Folder structure (one project, layers as folders):**

```
src/Backend.csproj
  Domain/         Entities, Exceptions, Interfaces
    → Application/  DTOs, Mappings, UseCases
      → Infrastructure/  Persistence, Sources, Options, Services
        → Api/   Controllers, Middleware, DependencyInjection
tests/
  Domain.Tests/           Entity + exception unit tests
  Application.Tests/      Use case + service + middleware unit tests
    Helpers/               Shared test factories (CVTestDataFactory, DeepLTestFixture)
    Sources/               WordCvSourceTests + DocxTestDocumentBuilder
  Integration.Tests/      Full HTTP pipeline via WebApplicationFactory
```

**SOLID — Single Responsibility enforced:** Every production file must stay ≤ 250 lines. Large classes are split into focused helpers:

```
Infrastructure/Sources/
  WordCvSource.cs           Orchestrator: DI, caching, file validation
  CvDocumentReader.cs       Opens DOCX, iterates body, collects sections
  TextFormatter.cs          Bold + hyperlink extraction from paragraphs
  SectionHelper.cs          Section headers, map building, line extraction
  ContactParser.cs          ContactInfo from lines (email, phone, etc.)
  ExperienceParser.cs       Experience entries (new + legacy format)
  SkillsParser.cs           Skills from text lines or table
```

- Each layer registers its own DI via a static `DependencyInjection` class with extension method (`AddApplication()`, `AddInfrastructure()`), plus `AddApiServices()` in the API layer.
- DTOs are `record` types; mapping is hand-written extensions (no AutoMapper).
- Use cases follow CQRS-lite: `GetCVQuery` / `GetCVHandler` / `GetCVResult`.
- `GlobalExceptionHandler` middleware maps `DomainException` → 400, `NotFoundException` → 404.
- Namespace root: `Backend.*` (not `MyCV.*`).
- API uses `[ApiController]` + `[Route("api/v{version:apiVersion}/[controller]")]` with URL segment versioning. Current version: `v1`. Add `[ApiVersion("X.Y")]` to controllers. Swagger via `Swashbuckle.AspNetCore` (no `Microsoft.AspNetCore.OpenApi`).

**Backend launch URL:** `http://localhost` (from `Properties/launchSettings.json`). Only HTTP in development — firewall-friendly and matches Vite proxy scheme.

**CORS:** Allows `http://localhost`, `http://127.0.0.1`, `https://localhost` with `AllowCredentials()`.

**Editorconfig conventions (C#):** 4-space indent, CRLF, file-scoped namespaces, `_camelCase` private fields, `I` prefix for interfaces, `Async` suffix for async methods.

**Clean Code (C#):**
- **Single exit per method**: Validate early with guard clauses (`if (condition) return;`), then proceed. This avoids deep nesting and keeps the main path linear.
- **Extract condition logic**: Complex boolean expressions should be extracted into well-named private methods (e.g. `IsKnownWorkMode(value)`, `HasSectionHeader(lines)`).
- **Methods do one thing**: If a method contains a loop that does two different things, split it. Each loop, switch, or condition block should have a single responsibility.
- **Name by intent, not by format**: Parsing helpers must not use `Word` or `Docx` prefixes — they describe the domain structure, not the file format. The top-level orchestrator (e.g. `WordCvSource`) is the single exception; if the source format changes, create a new orchestrator and reader class rather than renaming existing ones.
- **Self-documenting code over comments**: No inline documentation comments (`//`, `///`) on implementation logic. Use expressive method/variable names instead. Reserve XML doc comments for public API surfaces.
- **Small private methods**: Keep each private method under ~30 lines. Validate-and-throw guard blocks should be extracted into named validation methods. Parsing state-machine steps should be extracted into focused helpers.

## CI (`.github/workflows/ci.yml`) + CD (`.github/workflows/cd.yml`)

Triggers on push to `main` (or manual `workflow_dispatch`). Concurrency group `ci-${{ github.ref }}` with `cancel-in-progress: true` prevents Docker tag races. Six jobs (version 5m, release 5m, frontend 10m, backend 10m, docker-api 15m, docker-frontend 15m timeouts):
- **Version:** Conventional-commit semver. `mathieudutour/github-tag-action` reads the latest `v*` tag, analyzes commits since (`feat:`→minor, `feat!:`/`BREAKING CHANGE:`→major, else patch), and pushes the new git tag. Outputs `version` (e.g. `1.4.0`) plus `new_tag`/`previous_tag`/`prerelease` for the Release job. Bump gated on `push` (skipped on re-runs/`workflow_dispatch`, which fall back to `git describe`). Needs job-level `contents: write`. Seed baseline: `v1.0.0`. Intentionally fast (~4s): everything API-bound lives in the parallel Release job, so image tagging/docker jobs are never delayed by `api.github.com` latency.
- **Release:** Parallel job (`needs: version`, push-only + a fresh `new_tag`, `continue-on-error: true`) that cuts the matching GitHub Release (`softprops/action-gh-release`) whose body is the full `git log --oneline` commit list since the previous tag (no auto compare-link). Kept out of Version because this API call is the slowest/most failure-prone step (6–8s normally; observed riding out a multi-minute `api.github.com` incident). `continue-on-error` ensures a release-API failure can never fail CI — which would block CD — since tags and images are the deploy contract, releases are cosmetic.
- **Frontend:** `npm ci` → `npm run build` → `npm run test`
- **Backend:** `dotnet restore` → `dotnet build` → `dotnet test`
- **Docker API:** Builds and pushes API image to GHCR tagged `<version>` + `<sha>` (`latest` removed).
- **Docker Frontend:** Builds and pushes frontend image to GHCR tagged `<version>` + `<sha>`. Uses `build-args` for `VITE_API_URL` and `VITE_CSP_*` vars.

**CD:** Manual `workflow_dispatch` (optional `image_version` input = rollback/deploy a chosen past version) or automatic after CI succeeds on `main` (via `workflow_run`). Five sequential jobs: `prepare` (5m) → `deploy-api` (10m) → `health-check` (5m) → `deploy-frontend` (10m) → `health-check-frontend` (5m). `prepare` (replaces the old `ensure-network`) is the single root job carrying the CI-success `if` guard: it checks out `workflow_run.head_sha` (`fetch-depth: 0`), resolves the image version once (`image_version` input override → `git describe --exact-match` → sha fallback) as a job output, and logs into GHCR **on the server** (authorizing the later remote pulls). The `deploy-*` jobs therefore contain no checkout/version-resolution/registry-login — they consume `needs.prepare.outputs.version` and just `docker pull`/`run` the versioned tag `$IMAGE:$VERSION` (never `latest`). `deploy-frontend` waits on `health-check`, preserving the serial API→frontend gate (frontend only rolls after the API is healthy). Both health jobs probe the **origin over SSH** (`curl` to `127.0.0.1:${{ vars.BACKEND_PORT }}/health` and `127.0.0.1:${{ vars.FRONTEND_PORT }}` `/` + `/api/v1/cv`, sleep 5 + 5×3s retries) — never the public hostname, because Cloudflare's managed challenge 403s datacenter clients (GitHub runners) while passing browsers, so public curl probes are unreliable from CI. A failing check fails the whole run.

**CV fetch (in `deploy-api`, before container recreation):** The `cv.docx` file never enters the repo. A fetch step downloads it from a password-protected share link of a File Station shared folder over the existing SSH hop (secrets `CV_SHARE_URL` + `CV_SHARE_PASSWORD`, transported base64-over-stdin, never in `ssh` argv). Flow: `ep = base64(UTF-8 password)` → `share.cgi?func=check_passwd` must return `"status": 1` (any other status = wrong password/link) → `share.cgi?openfolder=normal&fid=<ssid>` serves raw file bytes (no session cookie; `ep` is passed as a query param). Validated before install: >0 and ≤5 MB (`MaxFileSize`), ZIP magic `504b0304`, `word/document.xml` present. Installed atomically (`cv.docx.tmp` → `mv` to `/opt/mycv/data/cv.docx`). Any failure exits before `docker rm`, so the old container keeps serving. Replacing the file in the shared folder keeps the same `ssid` link valid.
**Runners:** All jobs pinned to `ubuntu-24.04` (not `ubuntu-latest`) so image migrations (e.g. the Ubuntu 26 rollout) never change the build environment unexpectedly.
**Security:** All GitHub Actions pinned to commit SHA digests (with `# vX.Y.Z` version comment).
**Public repo hygiene:** Any infrastructure detail (hostnames, URLs, IPs) that appears in workflow logs must use `${{ secrets.* }}` (masked) instead of `${{ vars.* }}` (visible). The CD workflow's `API_HOST` is a secret for this reason. CI vars like `VITE_API_URL` are intentionally public (inlined into the website's JS bundle).

## Skills (`.opencode/skills/` + `.agents/skills/`)

| Skill | Purpose |
|-------|---------|
| `vite` | Vite config, build, plugins |
| `frontend-design` | Production-grade frontend design, aesthetic direction, design systems |
| `typescript-code-review` | TypeScript code review best practices |
| `dotnet-clean-architecture` | Clean Architecture project structure |
| `dotnet-domain-entity-generator` | DDD entity patterns |
| `dotnet-repository-pattern` | Repository pattern with EF Core |
| `moq-testing` | Unit testing with Moq + xUnit + FluentAssertions |
| `vercel-react-best-practices` | React performance patterns (installed from skills.sh at `.agents/skills/`) |

## Principles

- **DRY — Don't Repeat Yourself.** Any duplicated logic across both frontend and backend must be extracted into a shared module or utility. This applies to pure functions, type definitions, configuration maps, string normalization, and any other repeated code. If a pattern appears more than once, it should be unified — provided the extraction makes semantic sense and doesn't introduce unnecessary indirection.

- **SOLID — Single Responsibility enforced:** Every production file (frontend CSS/TS, backend C#) must stay ≤ 250 lines. Large classes are split into focused helpers. This applies to both frontend and backend code.

- **Never commit or push.** All version-control operations are the maintainer's responsibility. Agents may create, edit and delete files, stage changes if explicitly asked, and report exactly what changed — but they must NOT run `git commit`, `git push`, `git tag`, `git merge`, `git rebase`, `git reset --hard` or any other operation that writes to history or to the remote. Leave the working tree ready for the maintainer to review and commit.

## Cleanup Hygiene

Before marking any feature/refactor PR as complete, verify these common dead-code sources are not reintroduced:

### Frontend
- **Dead CSS**: After removing a component/feature, grep all component files under `styles/` + `animations.css` for any class names or `@keyframes` that are no longer referenced in any `.tsx`/`.ts` file. Remove the orphaned rules.
- **Unused translation keys**: After removing a UI element, check if its `t('key')` call is gone. If so, delete the key from both `en.ts` and `es.ts`. Keep `nav.dot*` keys (used by scroll-progress in `App.tsx`).
- **Orphaned utility files**: When consolidating or refactoring (e.g. merging 3 company lookup files into 1), delete the old files and update all imports. Check AGENTS.md + README.md for stale file references.
- **One-off scripts**: Image conversion, data migration, or generation scripts (`scripts/`) that were run once should be deleted after use. Remove their devDependencies too (e.g. `sharp`).
- **Empty directories**: Delete empty dirs like `src/core/` left behind after refactors.

### Backend
- **Orphaned exception/class**: If a domain exception or class is no longer thrown, caught, or imported by any code, delete the file.
- **Dead variables**: After extracting config setup, check for orphaned `var` assignments where the value is never read.
- **Unused `using` directives**: After signature changes, remove any `using` that is no longer required for compilation.
- **`GenerateDocumentationFile`**: Turn off if no XML doc comments exist and no consumer reads the generated `.xml` file. Remove `1591` from `NoWarn` alongside it.

### Both
- **Temp files**: Word lock files (`~$*`) and OS artifacts should be in `.gitignore`, never committed.
- **Translation fallback strings**: If offline/fallback strings are hardcoded in the repository code, the corresponding translation keys should be deleted. Don't maintain both.
- **README + AGENTS.md drift**: Every file rename, deletion, or structural change must update the architecture tree and file references in both docs.

- **Clean Architecture discipline:** The Domain layer must have ZERO awareness of external concerns — no file paths, no env vars, no DB contexts, no HTTP. Infrastructure handles all external data access. Application orchestrates use cases. API presents results. Before placing any code or file, ask: *which layer does this belong to?*
- Always run commands from the specific subdirectory (`frontend/` or `backend/`).
- Backend uses centralized package management (`Directory.Packages.props`). All packages must be stable (no preview versions).
- `NoWarn` suppresses CS1591 (missing XML docs) and CA1707 (test naming underscores).
- Frontend `index.html` lives in `src/`, so `vite.config.ts` needs `root: 'src'`, `envDir: '..'`, and HTML paths are relative to `src/` (e.g. `./main.tsx`, not `./src/main.tsx`).
- **Backend dev port has a single source**: `backend/src/Properties/launchSettings.json` (`profiles.Backend.applicationUrl`). `vite.config.ts` reads that JSON (via `fs`, guarded with `existsSync`) to derive the `/api` proxy target and Vitest's `VITE_API_URL`; `predev` runs `frontend/scripts/dev-prep.mjs`, which reads the same file to kill the port before starting. The port literal lives only in `launchSettings.json` — never in `vite.config.ts`, `package.json`, or any workflow (deployment takes its port from `vars.BACKEND_PORT` / `vars.FRONTEND_PORT`). The `existsSync` guard is required: the frontend image builds with `context: frontend`, so `backend/` is outside the Docker build context — a static `import` of that JSON crashes `vite build` inside the image. When the file is absent the derived values are empty, which is safe because they are dev/test-only (production gets its URL from the `VITE_*` build args, and neither the dev proxy nor Vitest runs in the image).
- Backend `global.json` requires `rollForward: latestMajor` (not `latestPatch`) to work on SDK versions newer than 10.0.203.
- Backend tests use **Moq** (not NSubstitute). Test projects: Domain.Tests (5), Application.Tests (73), Integration.Tests (21).
- Integration.Tests uses `WebApplicationFactory<Program>` with a temp .docx fixture. Always reset static state (e.g. `DiscordErrorNotifier.ResetCooldown()`) in test setup. `Program.cs` declares `public partial class Program { }` at file end so `WebApplicationFactory<Program>` can reference it — no `InternalsVisibleTo` needed.
- Namespace root is `Backend.*` — no `MyCV` prefix anywhere in the backend.
- **README must be kept in sync** — every change that adds, removes, or modifies a feature, directory, dependency, configuration key, or command must also update `README.md` (stack table, architecture tree, config table, quick start, how it works). This is enforced in code review.
- **DOCX file is immutable** — the `cv.docx` file must never be modified. All derived data (company URLs, logos, etc.) must be provided via hardcoded frontend maps (`CompanyData.ts` with `CompanyMatch.ts` factories). The DOCX parser must remain backward-compatible with the old 2-line format (`Company | Location` → `Role | Period`). Company logo/URL/image matching uses accent-normalized prefix-based fuzzy matching.
- Frontend Vitest setup: `tests/test-setup.ts` imports `@testing-library/jest-dom/vitest`. Vitest config in `vite.config.ts` `test` block with `happy-dom` environment, `VITE_API_URL` env var, and `globals: true`.
- **Feedback flow**: FAB (fixed bottom-right) → modal with name, stars, optional comment → toast notification (bottom-right, 5s auto-dismiss, gold left accent). Country auto-detected via `Intl.DisplayNames`, sent in POST body but not shown. Comment is optional, only included in Discord embed when non-empty.
- **Cookie notice**: Informational full-width bottom bar (no analytics/ad cookies — only theme/locale `localStorage` + Cloudflare security cookies). Acknowledgment stored as versioned JSON in `cv-cookie-consent` (`src/ui/consent.ts`; statuses `acknowledged`/`accepted`/`rejected` — the latter two reserved for a future consent flow). Version mismatch re-shows the notice; footer "Cookie settings" clears the record and dispatches `cookie-notice:reopen`. While visible the bar publishes `--cookie-h` so the feedback FAB/toast shift above it. Mounted once in `main.tsx` (covers loading/offline/loaded App states). Copy is static i18n (`cookie.*` keys in both `en.ts`/`es.ts`) — UI strings must never depend on DeepL so the offline page keeps working. **DOM class names must avoid `cookie`/`consent`/`gdpr` signature terms**: adblock cosmetic filters (e.g. AdGuard Cookie Notices `##.cookie-notice:not(body):not(html)`) hide such elements on every site — the bar uses the neutral `site-note*` / `footer-notice-link` naming.
- **Loading sprite**: The loading state shows `public/loading/{locale}-{theme}.webp` (four variants — `en-light`, `es-light`, `en-dark`, `es-dark`), all 603×726 with identical framing so they are drop-in interchangeable. The word is baked into the image, so the accessible copy lives in a visually hidden `role="status"` element (`.sr-only` in `utilities.css`) carrying `loading.message`; the `<img>` itself stays decorative (`alt=""`) so screen readers hear the word once, not twice. The sprite has a transparent background and must sit above the animated background layers — it needs `position: relative; z-index: 2`, like `#intro`. The path is built by `loadingSpritePath` in `src/ui/loadingSprite.ts`; the sibling locale's sprite is **preloaded** (`preloadLoadingSprite`) on hover/focus/click of the locale trigger and on a theme toggle, because otherwise the overlay would mount with a blank centre while the 100 KB image downloads — the page would visibly change language before the sprite appeared. Preloading on hover is what buys the lead time; the click alone is too late, since the overlay mounts on the next frame.
- **Loading vs refreshing**: `CVContext` derives two flags from one `pending` flag — `loading` (nothing to show yet, so the full-page sprite renders in the page flow) and `refreshing` (a fetch is in flight but the previous CV is still available). The previous CV is never cleared while a locale refetch is in flight, and a locale switch must NOT tear the page down: it renders `<LoadingState variant="overlay" />` — a fixed, frosted full-viewport panel (`z-index: 95`, so the navbar stays interactive above it) with the sprite in the new language on top. The page underneath stays mounted, so tearing it down is never the answer: unmounting the tree resets `window.scrollY` to 0 and throws the reader back to the top of the CV. The overlay is held for a minimum duration by `useMinimumVisible` (`MIN_LOADING_MS`, 500 ms) so a fast or cached response cannot make it flash past unnoticed — the repository serves an already-loaded locale from its in-memory cache, which resolves in a microtask. Two CSS traps to keep in mind for that overlay: it must reset `max-width: none; margin: 0` (the base `section` rule caps it at 1100px and centres it, leaving unblurred strips at the edges), and it must be excluded from the `lang-transition` pulse (`section:not(.loading-state)`) — that pulse scales sections to 99%, which shrinks the full-viewport panel and opens a visible gap along its border.
- **Two Discord webhooks**: `DiscordErrorNotifier` (red embed, 1h cooldown via static `_lastAlertTime`, uses `ErrorWebhookUrl`). `DiscordFeedbackNotifier` (green embed with fields array, no cooldown, uses `FeedbackWebhookUrl`). Both have empty-URL and invalid-URL guards, 5s timeout. CD passes both via `Discord__ErrorWebhookUrl` and `Discord__FeedbackWebhookUrl` env vars.
- **DeepL translation scope**: Skills grid (categories/subs/items) and experience narratives translate; payloads after `Tech Stack`/`Core`/`Tooling` markers stay untranslated (`DescriptionSegmenter` sends only the inner label word to DeepL and rebuilds `**`/`:` decoration byte-for-byte). Frontend classifies tech-stack lines with `t('exp.techStackLabel')` — en `'Tech Stack'`, es `'Stack tecnológico'` (must stay in sync with backend `TranslatedCVBuilder.ApplyOverride`, which maps `Pila tecnológica` → `Stack tecnológico`). Narrative description segments are prefixed with `I ` before DeepL so Spanish (and any future target language) always renders first-person singular — English past tense doesn't mark person, so without the prefix DeepL flips between *desarrolló* and *desarrollé*. `ApplyOverride` also canonicalizes an exact `Fundamental` translation to `Núcleo` (ES label for `Core`); the whole-string equality keeps the word intact when it appears inside narrative prose. Texts DeepL auto-detects as the target language and returns unchanged (e.g. mixed English/Spanish skill items like `Developing with Windows Azure | Proyecto Universidad Empresa`) are re-sent once with an explicit `source_lang=EN` and the results merged; retry failures keep the initial passthrough (log-only, no Discord alert).

## Security & Quality Baselines

Every file change must uphold these invariants:

### Supply Chain
- All GitHub Actions must be pinned to **commit SHA digests**, not major version tags. Add a `# vX.Y.Z` comment after the SHA.
- `npm audit` must report **0 vulnerabilities** before any merge.
- All packages (npm + NuGet) must be **stable releases** — no `-beta`, `-alpha`, `-rc`, `-preview`, `-next`, `-dev`, or `-canary` prerelease suffixes. Every direct dependency version must be a stable SemVer release with no tag suffix. Transitive dependencies with prerelease tags should be flagged and evaluated for replacement if viable.
- All NuGet packages must use central version management (`Directory.Packages.props`), with stable versions only (no preview versions).

### Docker
- The backend image pins no port: `ASPNETCORE_URLS` is supplied at deploy time from `vars.BACKEND_PORT` (`-e ASPNETCORE_URLS=http://+:${{ vars.BACKEND_PORT }}`), mirroring how the frontend takes `PORT` from `vars.FRONTEND_PORT`. No port literal may appear in the image or the workflow — deploy config stays driven by those variables.
- No `HEALTHCHECK` instruction in Dockerfiles — health verification lives exclusively in the CD pipeline (`health-check` and `health-check-frontend` SSH-probe the containers' published ports on `127.0.0.1`), keeping a single check path that fails the deployment run.
- `Dockerfile` should use targeted `COPY` paths (not `COPY . .`).
- Frontend Docker image: `ghcr.io/s3rbr0p4r/mycv/mycv-frontend` (nginx:alpine, serves built `dist/` on configurable port via `${PORT}` env var).
- Backend Docker image: `ghcr.io/s3rbr0p4r/mycv/mycv-api` (aspnet:10.0).
- Run as non-root via `USER $APP_UID`.
- **Docker networking**: Both containers run with `--network host`, so they bind directly to the host's `BACKEND_PORT` / `FRONTEND_PORT` — there is no `-p` mapping, no static `--ip`, no `--network-alias`, and no follow-up `docker network connect` into `npm_network` (a host-network container cannot join a second network). Besides removing a whole failure mode, this drops the static-IP contention that made re-deploying the same version die with `Address already in use`. Frontend nginx reaches the API over the shared host loopback — `proxy_pass http://127.0.0.1:${BACKEND_PORT}/api/` — because the old `mycv-api` DNS alias only ever existed on the bridge networks. Nothing creates `mycv-net` any more. Ingress is unaffected: the project's two Cloudflare tunnels target the host directly — `localhost:${BACKEND_PORT}` for the API and `localhost:${FRONTEND_PORT}` for the frontend — which is precisely what host networking exposes. **Consequence:** the containers are no longer addressable *from other containers* over `npm_network`, so anything that routed to them that way must now go through the host.
- **nginx reverse proxy** (`frontend/nginx.conf`): Location block `/api/` proxies to backend, sets `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, and `Origin` (from `FRONTEND_URL` env var) so `OriginValidationMiddleware` allows proxied requests. `location = /index.html` sends `Cache-Control: no-cache` so every visit revalidates HTML (fresh build after deploy); hashed assets keep long edge caching.
- `FRONTEND_URL` env var must be passed to the frontend container (used by nginx template via `envsubst`). Set in CD via `-e FRONTEND_URL=${{ vars.FRONTEND_URL }}`.

### Frontend Build
- `vite.config.ts` must have `build.emptyOutDir: true` to prevent stale asset accumulation.
- `.env.production` must exist and provide production-safe CSP values (`'unsafe-inline'` only in dev).
- `dist/` must not contain orphaned or stale assets from prior builds.

### CSP
- Production CSP must NOT include `'unsafe-inline'` for `script-src` (Vite extracts all JS to separate files).
- Frontend CSP: both `<meta>` tag (in `index.html`) and backend `Content-Security-Policy` header must be kept in sync.
- Backend responses should include `Content-Security-Policy` header as defense-in-depth.
- CSP env vars in `.env` files must be **double-quoted** to preserve single quotes for CSP keywords (e.g. `VITE_CSP_SCRIPT_SRC="'self'"`). Node.js 24's `parseEnv` strips bare single quotes. GitHub variables bypass this and use bare CSP syntax (e.g. `'self'`).

### Testing Coverage
- Every **class** in the backend must have corresponding test coverage (unit or integration) — mandatory, no exceptions.
- Every **React component** should have at least a smoke test (renders without error).
- Every **custom hook** should have behavior tests via `renderHook`.
- Integration tests must reset static state (e.g. `DiscordErrorNotifier.ResetCooldown()`).
- **Removing production code must also remove its tests** — when a feature, header, endpoint, or class is deleted, all corresponding test assertions and test files must be deleted alongside it. Orphaned tests that assert deleted functionality will fail.

### Accessibility
- Interactive elements must have `aria-label` or visible text labels.
- Dropdown menus need `aria-expanded`, `aria-haspopup`, `role="menu"`, and `role="menuitem"`.
- Skip-to-content link recommended at the top of `App.tsx`.

### Clean Code (enforced)
- Methods do one thing (≤ ~30 lines per private method).
- Single exit per method — guard clauses first, main path linear.
- Complex boolean conditions extracted into named private methods.
- No inline documentation comments (`//`, `///`) on implementation logic.
- Parsing classes describe the domain structure, not the file format (name by intent).
- **Middleware and inline logic extracted into dedicated classes** — inline `app.Use(...)` lambdas in `Program.cs` that contain standalone logic (security headers, health checks, etc.) must be extracted into `IMiddleware` implementations registered via DI, following the same pattern as `GlobalExceptionHandler` and `SecurityHeadersMiddleware`. This keeps `Program.cs` focused on the pipeline composition, not the implementation details.
