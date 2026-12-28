# Portfolio Content Manager (local Mac)
1. In GitHub Desktop, open the **Portfolio** repository and switch to the feature branch.
2. Fetch/Pull origin. Save or commit existing edits before pulling.
3. Double-click `_content-manager/start.command` (Node.js is required), or run `node _content-manager/server.cjs` from the repository root.
4. Open **http://127.0.0.1:8766/**. UAAD can stay on its separate port 8765.
5. Edit, preview and **Save locally**. GitHub Desktop shows the changes to review and commit/push. Nothing is published automatically.

### What the editor covers
Curation, Event Production and Design project cards and covers; stable URL slugs; existing display dates/years; searchable tags and ordered cards; short and full copy; participants and program; gallery photos/videos with existing paths and metadata; Writing / Editing; Music bio/audio/shows; CV sections and entries; Home bio/roles/portraits; current positions, homepage activity and contact links. All eight existing JSON formats remain intact. Text that previously supported inline HTML can be formatted safely in a single editor (bold/italic/underline); gallery handles media rather than changing the public layout. Advanced JSON preserves additional fields. Drag grips show an insertion line, and focused grips support arrow keys.

### Homepage activity
Automatic mode shows up to 3 pinned items, curated dated entries and performances within 45 days past / 120 days ahead (deduplicated by URL). It uses actual dates, not the manually authored performance status, so expired events do not stay "upcoming." When there are no current items, it uses your optional evergreen fallback, or the latest actually dated public projects/performances with a clear fallback heading (default "Recent work"). Manual mode displays the existing list exactly. The initial two December entries are preserved; their normal expiry advances the section without manual effort. The existing homepage layout is unchanged.

### Audit and implementation
- Eight JSON source files, 29 project records and five writing/publication records; the original hash routes, media URLs, authored dates, ordering and public visual styling are preserved. The homepage rule above is the only intended public behavior change.
- Current repository tree contains 854 tracked paths; all current media references exist. Approx. 65 tracked Finder metadata files were unnecessary; removed them from the feature branch and ignored future copies. Kept historical backup `curation copy.json` because its contents differ.
- Local-only HTTP server binds 127.0.0.1:8766; checks Host, Origin and per-session CSRF for writes; allowlists URLs and paths; rejects traversal/symlinks and unsafe markup; stages new media before save; uses atomic file writes and rollback for reported failures; locks existing project slugs. No GitHub token, database, remote account or paid backend.
- The manager is in an underscore-prefixed directory (excluded by default Jekyll Pages processing). It contains no credentials and is designed for local use only. Validation workflow does not deploy the site.
- Optional future optimizations, deferred to avoid changing the public experience: optimize large GIF/JPG/MP4 asset variants (largest current files are approximately 61 MB, 57 MB and 49 MB), review whether the older curation backup is still needed, derive music show status from dates after discussing display behavior, and eventually reduce inline public-renderer HTML in favor of safe DOM creation. No media files were compressed or deleted.
- An existing hidden hover-preview placeholder references work-preview.jpg (not tracked); it stays hidden until a real project cover is assigned. Left alone to preserve rendering and behavior.

### Testing
`node --test _content-manager/test.cjs` validates actual data, tracked media, route entry point, unchanged roundtrip, save/preview isolation, rollback, slug immutability, localhost security and homepage rules. A CI-only browser smoke check exercises the manager and actual public preview. No runtime packages are required.
