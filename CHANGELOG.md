## [1.5.1](https://github.com/PabloViniegra/sqlito/compare/v1.5.0...v1.5.1) (2026-11-29)

### Bug Fixes

- improve command palette and SQL autocomplete ([61ed41d](https://github.com/PabloViniegra/sqlito/commit/61ed41d7b4ad8a6bdc449fcfcd3dcc5dee51030a))

# [1.5.0](https://github.com/PabloViniegra/sqlito/compare/v1.4.1...v1.5.0) (2026-11-29)

### Features

- harden everyday use from QA findings ([859fe49](https://github.com/PabloViniegra/sqlito/commit/859fe498d9452d05a748691c20bf5b5a7de96f92))

## [1.4.1](https://github.com/PabloViniegra/sqlito/compare/v1.4.0...v1.4.1) (2026-11-29)

### Bug Fixes

- build after version bump so --version is correct ([620d1c9](https://github.com/PabloViniegra/sqlito/commit/620d1c9e17fb74a41ee1e607db61ec71d2015e85))

# [1.4.0](https://github.com/PabloViniegra/sqlito/compare/v1.3.0...v1.4.0) (2026-11-29)

### Bug Fixes

- add GEMINI.md to .gitignore ([81c473b](https://github.com/PabloViniegra/sqlito/commit/81c473bfa61227d8d9de9156074d038a736cb50f))

### Features

- add output view modes, horizontal column scroll, and result inspector ([e428fb2](https://github.com/PabloViniegra/sqlito/commit/e428fb208ef753699a906fb1c1df1ee7dcb828ce))

# [1.3.0](https://github.com/PabloViniegra/sqlito/compare/v1.2.1...v1.3.0) (2026-10-27)

### Features

- run SQLite in a cancellable worker process ([8951878](https://github.com/PabloViniegra/sqlito/commit/895187816e3d20e229dbdfe13b11c36a2cbb6d26))

## [1.2.1](https://github.com/PabloViniegra/sqlito/compare/v1.2.0...v1.2.1) (2026-10-27)

### Bug Fixes

- resolve React Doctor diagnostics ([117c0cc](https://github.com/PabloViniegra/sqlito/commit/117c0ccce00142c15b489fb3885ad5f3e8019672))

# [1.2.0](https://github.com/PabloViniegra/sqlito/compare/v1.1.1...v1.2.0) (2026-08-25)

### Features

- **presentation:** add animated intro reveal for the SQLITO header ([5f286d7](https://github.com/PabloViniegra/sqlito/commit/5f286d7730fa27b39fbfc60b8349fa02c8c8eb82))

## [1.1.1](https://github.com/PabloViniegra/sqlito/compare/v1.1.0...v1.1.1) (2026-08-24)

### Bug Fixes

- **presentation:** keep layout within terminal bounds at any width or height ([80bcad0](https://github.com/PabloViniegra/sqlito/commit/80bcad042049efff14490446c9b45d79895a1068))

# [1.1.0](https://github.com/PabloViniegra/sqlito/compare/v1.0.1...v1.1.0) (2026-08-24)

### Bug Fixes

- **history:** atomic rewrite, single-flight queue, surface save errors, distinguish plan outcomes ([af722e5](https://github.com/PabloViniegra/sqlito/commit/af722e56ee60051e6a58173140a07b8e91637896))
- **keymap:** cancel reverse-search on Ctrl+C instead of quitting ([44d4069](https://github.com/PabloViniegra/sqlito/commit/44d406926a15aeb2b582203d27014ffbe4423b04))
- **keymap:** prevent Tab from inserting a literal tab character ([5018f38](https://github.com/PabloViniegra/sqlito/commit/5018f383d20451ba5999660960827cbf816bbfcd))
- resolve 81% of anti-slop lint findings ([ab0f52b](https://github.com/PabloViniegra/sqlito/commit/ab0f52b9c0b03bcb62ee435eb6c20e91ce92981b))

### Features

- **ci:** surface anti-slop findings as warnings, unblocking the release pipeline ([100297d](https://github.com/PabloViniegra/sqlito/commit/100297d7c8090570b32e6c68ea48a58b14feb5cf))

## [1.0.2](https://github.com/PabloViniegra/sqlito/compare/v1.0.1...v1.0.2) (2026-08-24)

### Bug Fixes

- **history:** atomic rewrite, single-flight queue, surface save errors, distinguish plan outcomes ([af722e5](https://github.com/PabloViniegra/sqlito/commit/af722e56ee60051e6a58173140a07b8e91637896))

## [1.0.1](https://github.com/PabloViniegra/sqlito/compare/v1.0.0...v1.0.1) (2026-07-10)

### Bug Fixes

- **packaging:** rename npm scope to @pablo-v/sqlito ([2d64318](https://github.com/PabloViniegra/sqlito/commit/2d643180be81fb4218250bff6a6aa8bf479d6059))

# 1.0.0 (2026-07-10)

### Bug Fixes

- **.gitignore:** add .opencode directory to ignore list ([00ffb4a](https://github.com/PabloViniegra/sqlito/commit/00ffb4a64aa971aed66a9829f830e7ca8bf27c18))
- clear prompt after dot-command dispatch ([9de8332](https://github.com/PabloViniegra/sqlito/commit/9de833263cb8bd6f67e777895c09ff3af69a6c4f))
- **cli:** import ./cli with actual .tsx extension at runtime ([4f8fd0e](https://github.com/PabloViniegra/sqlito/commit/4f8fd0ed6e1a9b79af4d36233f2a082b03cf5720))
- **scroll/slice-3:** reverse pastQueries render order ([a0803a0](https://github.com/PabloViniegra/sqlito/commit/a0803a0ca134fa77f305b870fe5fe1b21c33fb13))
- stop app resetting and flickering while typing ([83106cb](https://github.com/PabloViniegra/sqlito/commit/83106cb6824d215ce2469813ad13963b5a45a223))
- **test:** force interactive Ink rendering under CI ([4df8cf5](https://github.com/PabloViniegra/sqlito/commit/4df8cf564c584835e9a8e78d803b9e195ddb0bae))
- **ui:** render results in middle of screen, keep prompt visible ([fc14c3b](https://github.com/PabloViniegra/sqlito/commit/fc14c3b4ba77a17395a2b92c7b53a7cfaff432d1))
- **ux:** show lastInsertRowid only for INSERT/REPLACE statements ([ae9ec85](https://github.com/PabloViniegra/sqlito/commit/ae9ec85fec98908fe17b29c47356cb9a10d23694))

### Features

- add db:seed script for generating sample database fixtures ([338ca0c](https://github.com/PabloViniegra/sqlito/commit/338ca0cc4d55786519edc69071616482598da971))
- add Graphify setup script and documentation for knowledge graph generation ([3acd7f2](https://github.com/PabloViniegra/sqlito/commit/3acd7f26488094e900fa10fbbd093c6fe1c5679f))
- **copy/slice-2:** add .copy command to copy last result to clipboard ([998ce69](https://github.com/PabloViniegra/sqlito/commit/998ce69ed1cab1ab9a5cd816fda8e050fbf053ea))
- enhance header with mascot sprite and layout adjustments ([19049ea](https://github.com/PabloViniegra/sqlito/commit/19049ea430889b3d8d278dcc257b1d94dc04be96))
- enhance theme support and improve UI components ([40cca9c](https://github.com/PabloViniegra/sqlito/commit/40cca9c4e292081f3e3f8305c6201a8d9c393dd2))
- **scroll/slice-1:** pastQueriesViewport helper + reducer scroll state ([dce4440](https://github.com/PabloViniegra/sqlito/commit/dce4440f7728b755d61a04a01d8afb13a0464dc6)), closes [#52](https://github.com/PabloViniegra/sqlito/issues/52)
- **scroll/slice-2:** wire PgUp/PgDn scroll + overflow indicator ([2866f56](https://github.com/PabloViniegra/sqlito/commit/2866f566dd3dc966ff5e866a1e495ff6bc0bbf7c)), closes [#54](https://github.com/PabloViniegra/sqlito/issues/54)
- update README with project overview and features; add CONTRIBUTING guide and LICENSE file; include logo asset ([359a044](https://github.com/PabloViniegra/sqlito/commit/359a04462567cb8480c99c8829635e25438e14c3))
- **ux/slice-1:** route reads/writes via stmt.reader ([66a7b25](https://github.com/PabloViniegra/sqlito/commit/66a7b25ab47b0e2180294048880c99ca8a3f1c19))
- **ux/slice-2:** readable tables — real width budget, min col width, column dropping ([b6a751b](https://github.com/PabloViniegra/sqlito/commit/b6a751baf85ca3b3b4e999e24a550809e66a34dc))
- **ux/slice-3:** REPL layout — newest above prompt, analytic height budget ([52e57be](https://github.com/PabloViniegra/sqlito/commit/52e57bee1521ca589b2dd4113e76d971b67ea12c))
- **ux/slice-4:** felt write feedback — prominent ✓ line + colored StatusBar chip ([ce3a46e](https://github.com/PabloViniegra/sqlito/commit/ce3a46e1478b8dc4073e92079f9d6acaf9703a46))
- **ux/slice-5:** error cards in the REPL flow ([bad827e](https://github.com/PabloViniegra/sqlito/commit/bad827e491f72af928768a0a51f41f4d9bc4abc8))
- **v0.1/slice-1:** tracer REPL — cli parses, opens DB, executes SELECT, renders rows ([ec2cfbd](https://github.com/PabloViniegra/sqlito/commit/ec2cfbd044e8238efe843a3c008d37a126cd269a)), closes [#2](https://github.com/PabloViniegra/sqlito/issues/2)
- **v0.1/slice-2:** QueryOutcome full — writes, errors render; empty input handled ([b5df9bf](https://github.com/PabloViniegra/sqlito/commit/b5df9bf9fc1cab2f3135453bea6cf0d6537e4eba)), closes [#3](https://github.com/PabloViniegra/sqlito/issues/3)
- **v0.1/slice-3:** cell polish — truncation, NULL rendering, terminal-width columns ([6b66acc](https://github.com/PabloViniegra/sqlito/commit/6b66acc211ef22882ba7510f0df074f21b2bc34e)), closes [#4](https://github.com/PabloViniegra/sqlito/issues/4)
- **v0.1/slice-4:** PRAGMA + EXPLAIN coverage, key handlers, comment-tolerant classification ([6ee2a95](https://github.com/PabloViniegra/sqlito/commit/6ee2a9528e78b67ef3850581d450cd770870f59a)), closes [#5](https://github.com/PabloViniegra/sqlito/issues/5)
- **v0.2/slice-11:** CSV .export — RFC 4180 + status slot ([e2e11ed](https://github.com/PabloViniegra/sqlito/commit/e2e11edf05ba09402f750cc5274843d2ebfbda78))
- **v0.2/slice-11:** escapeCsvField + ExportCsv use case (RFC 4180) ([34f4351](https://github.com/PabloViniegra/sqlito/commit/34f4351455544c8d8d23d20f774538c109ec51ac))
- **v0.2/slice-12:** autocomplete A — tables + keywords + Tab popup ([000a558](https://github.com/PabloViniegra/sqlito/commit/000a558473ce4f58dbfc5aedde9aa77d9773a0a8))
- **v0.2/slice-13:** persistent history — XDG JSONL + ↑/↓ + Ctrl+R reverse-search ([1043111](https://github.com/PabloViniegra/sqlito/commit/1043111bfd54b915badc22de899083c72f8c1e4e))
- **v0.2/slice-14:** schema entities + autocomplete B (column completion) ([8d0780f](https://github.com/PabloViniegra/sqlito/commit/8d0780f1cd19fd895b50914e79cc9c9263cc9c85))
- **v0.2/slice-7:** classify PRAGMA function-call form as write ([1197f8a](https://github.com/PabloViniegra/sqlito/commit/1197f8adbbacaff0ec40a6ad17ae03ec987939c8)), closes [#7](https://github.com/PabloViniegra/sqlito/issues/7)
- **v0.2/slice-8:** side-effect outcome variant + classifySideEffect helper ([3fed1f4](https://github.com/PabloViniegra/sqlito/commit/3fed1f4b632651feb8c91130d4f20fb921183e19))
- **v0.3/slice-16:** dot-command dispatcher registry + .tables/.schema/.indexes/.help/.quit ([2629197](https://github.com/PabloViniegra/sqlito/commit/26291978b86135d0949ed5de0ade03ac6e4648f0))
- **v0.3/slice-17:** FavoritesRepository interface + XdgFavoritesRepository ([bd549d0](https://github.com/PabloViniegra/sqlito/commit/bd549d07a755ae781f0fba1d393eb67bf5c1eb76)), closes [#17](https://github.com/PabloViniegra/sqlito/issues/17)
- **v0.3/slice-18:** query-plan tree + kind: 'plan' variant ([21d0830](https://github.com/PabloViniegra/sqlito/commit/21d083091d57a400c7a8015b69772c2a0646b5fb)), closes [#18](https://github.com/PabloViniegra/sqlito/issues/18)
- **v0.3/slice-19:** bind params through PreparedStatement + ExecuteQuery ([8144512](https://github.com/PabloViniegra/sqlito/commit/8144512f84b83ac93741c19df949333ed5ac06f1)), closes [#19](https://github.com/PabloViniegra/sqlito/issues/19)
- **v0.3/slice-20:** RunExplain + .explain ([c0f2dbb](https://github.com/PabloViniegra/sqlito/commit/c0f2dbb45830e1d666c8cd7faa72588d67eca12b))
- **v0.3/slice-21:** favorites use cases + .save / .favorites / .run / .forget ([8ce0dfd](https://github.com/PabloViniegra/sqlito/commit/8ce0dfd61e2271f6909a51207b224f73447ebf45))
- **v0.3/slice-22:** session variables + .set / .unset / .vars ([55ffe62](https://github.com/PabloViniegra/sqlito/commit/55ffe626eee25a88d93fdf4191693393891ea86a))
- **v1.0/slice-1:** consolidated command registry for HELP_TEXT + dot-command dispatch ([8a45233](https://github.com/PabloViniegra/sqlito/commit/8a452331621edb5c14a29bba4bfe49a092f0f1e4))
- **v1.0/slice-2:** theme backbone (entity + XDG repo + .theme command) ([330dc2c](https://github.com/PabloViniegra/sqlito/commit/330dc2caa7dd756bdce485bc7e20cba493f11d04)), closes [hi#contrast](https://github.com/hi/issues/contrast)
- **v1.0/slice-3:** theme applied to Header/Prompt/ResultsTable/AutocompletePopup ([205eb8c](https://github.com/PabloViniegra/sqlito/commit/205eb8cd110d7decd1f7612c332fe699fb3d88b5))
- **v1.0/slice-4:** extract StatusBar from Header, render after Prompt ([28fe27d](https://github.com/PabloViniegra/sqlito/commit/28fe27d118844d0f67b985795e8aef1ea637c138))
- **v1.0/slice-5:** command palette (Ctrl+P) + .command handler wiring ([dc256af](https://github.com/PabloViniegra/sqlito/commit/dc256afc522a6c24d0160b2f38e8dd1cce37c9d1))
- **v1.1/slice-10:** memoize Header/StatusBar/ResultsTable + render-counter test ([e067ad1](https://github.com/PabloViniegra/sqlito/commit/e067ad1535d1a477db54ec0946e4e88af60eb8c5))
- **v1.1/slice-11:** bench gate + e2e smoke + README + traceability ([37fb62a](https://github.com/PabloViniegra/sqlito/commit/37fb62af69efaff95b5150f378680d08b389ffd8)), closes [#31](https://github.com/PabloViniegra/sqlito/issues/31) [#42](https://github.com/PabloViniegra/sqlito/issues/42) [#41](https://github.com/PabloViniegra/sqlito/issues/41)
- **v1.1/slice-1:** enter alternate screen on mount, restore on unmount ([decd66a](https://github.com/PabloViniegra/sqlito/commit/decd66ad216bb7ba9db3575a082086d20e4de93d))
- **v1.1/slice-2:** useViewportSize hook + App resize wiring ([68f8582](https://github.com/PabloViniegra/sqlito/commit/68f85823764b383bf2aeb3007b931f9258f642bf))
- **v1.1/slice-3:** readline reducer + presentational Prompt + App basic dispatch ([a261dcf](https://github.com/PabloViniegra/sqlito/commit/a261dcfa3bdf09ef559edd38e214e22d34367fc6))
- **v1.1/slice-4:** wrap multi-line prompt + cursor ↑/↓ between rows ([d5f445b](https://github.com/PabloViniegra/sqlito/commit/d5f445b05e298509fdc058c954a68973b70c2bc1))
- **v1.1/slice-5:** kill + word-skip (Ctrl+AEKUW + Alt+arrows) ([8c5c003](https://github.com/PabloViniegra/sqlito/commit/8c5c0039fc427be56204f863a028fc13f6296cd0))
- **v1.1/slice-6:** history recall at edit boundary (bash-style ↑/↓) ([33347ab](https://github.com/PabloViniegra/sqlito/commit/33347abeefddf95262e620f194d13a8896a1428a))
- **v1.1/slice-8:** Ctrl+L clear screen + re-anchor prompt ([10297c3](https://github.com/PabloViniegra/sqlito/commit/10297c34f53e182028430c310ee9087ed38b5a0c))
- **v1.1/slice-9:** split useInput — autocomplete/palette precedence ([1db8218](https://github.com/PabloViniegra/sqlito/commit/1db821830aab6517aade988d43f1f9279a71ee48))
- **write-feedback/slice-1:** prepend outcome tag to result card header ([073b1b1](https://github.com/PabloViniegra/sqlito/commit/073b1b13856dbeee119a1e2a2b91b44c45d6ad88))
- **write-feedback/slice-2:** complete result tag feedback ([c4ce504](https://github.com/PabloViniegra/sqlito/commit/c4ce5047c52439fe818c26175bd2d806aa7540eb))
- **write-feedback/slice-3:** surface sqlite error code and fix error history mapping ([6f8b1fb](https://github.com/PabloViniegra/sqlito/commit/6f8b1fbe485fda31ebd4bec99a772db5811a577d))
- **write-feedback/slice-4:** rename lastRowsOutcome to lastOutcome, surface outcome chip in StatusBar ([3adc0b1](https://github.com/PabloViniegra/sqlito/commit/3adc0b17301eccf53f277954618374c2b1155a97))
- **write-feedback/slice-5:** recall-and-retry last failed SQL with ↑ ([ebc19b5](https://github.com/PabloViniegra/sqlito/commit/ebc19b5f2cbe0eea243d324b51b6770cf7ab8f7d))
