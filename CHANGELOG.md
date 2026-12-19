# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases use
[Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-12-19

First tagged release.

### Added

- A quiet side observer that reads completed turns and shows at most one short,
  evidence-based note above the composer when something may deserve attention.
- **Discuss in chat** to carry a note back into the composer without sending it
  automatically.
- Separate **Got it** and **Dismiss** actions: acknowledged notes are remembered
  across sessions for the current run, while dismissed notes are not.
- **Learn more** for an optional short explanation from the same observer reply,
  without an extra model call.
- Observer settings for check interval, hourly check budget, transcript budget,
  output tokens, request timeout, model, note sensitivity, and debug logging.
- A per-session rolling hourly limit (`maxChecksPerHour`, default `12`) to bound
  observer usage, plus `low`, `medium`, and `high` note sensitivity levels.
- English and Simplified Chinese interfaces, documentation, and screenshots.

### Fixed

- The note card now uses an opaque theme-aware background and a shadow so
  conversation text does not show through it.
- Observer model selection now reads DSH's model catalog through its injected
  service scopes, with the legacy session catalog kept as a fallback.

