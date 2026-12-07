# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/), versions follow [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.0]

### Added
- `discover`, `analyze` and `run` commands.
- DataForSEO Labs provider: competitor domains and top-20 ranked keywords with volume, traffic estimate, difficulty and intent.
- Claude Haiku fallback provider, used when DataForSEO credentials are not set. Suggested competitors are verified by fetching their home page.
- Optional LLM filter that keeps only direct competitors in DataForSEO results.
- Gap analysis: keywords competitors rank for in the top 20 where you are missing or rank below 20, grouped by term.
- On-disk cache for paid calls (`--cache-days`, `--fresh`), lock file, atomic writes.
- `--format table|json|csv`, `--output`.
- SSRF-safe site fetch for the site profile.
