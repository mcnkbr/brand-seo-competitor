# brand-seo-competitor

**Who are my real SEO competitors, and which Google searches do they get traffic from that I don't?**

`brand-seo-competitor` answers that from the command line. Give it your domain and it finds the sites
competing with you on Google, pulls the keywords each of them ranks for in the top 20, and prints the
ones you are missing, ordered by the traffic they bring. It is a small zero-dependency Node CLI.

![Sample run](docs/sample-output.png)

<sub>Illustrative output with made-up numbers. Source: [docs/sample-output.html](docs/sample-output.html).</sub>

```bash
node bin/competitor.js run --domain example.com
```

## What problem does it solve

Keyword research usually starts from a seed idea you already have. This starts from the market instead:

- Your SEO competitors are often not the companies you think of as competitors. They are whoever Google
  shows for the same searches.
- Once you know them, their top-ranking keywords are a ready list of searches your audience already makes.
- The keywords you don't rank for (a **keyword gap**) are the content and landing-page opportunities.

You get the list in one command, with search volume, estimated traffic and difficulty, as a table, JSON or CSV
you can feed into a spreadsheet or another tool.

## How it works

```mermaid
flowchart LR
  A[Your domain] --> B[Read your home page<br/>language and topic]
  B --> C[Find candidate competitors]
  C --> D[Drop noise<br/>social, marketplaces, gov, edu]
  D --> E[LLM keeps direct<br/>competitors only]
  E --> F[Top 20 keywords<br/>per competitor]
  A --> G[Your own ranking keywords]
  F --> H[Keyword gap]
  G --> H
  H --> I[Table / JSON / CSV]
```

1. **Read your site.** The home page title, description and headings give the topic and the language, which
   decide the Google market (country and language) to query.
2. **Find candidates.** The data provider returns domains that rank for the same keywords as you, with how many
   keywords you share.
3. **Clean the list.** Wikipedia, YouTube, social networks, big marketplaces, `.gov` and `.edu` are removed. With an
   Anthropic key, a model also rejects media, blogs and directories and keeps only sites that sell something like
   yours. Without a key it ranks by shared keywords.
4. **Pull keywords.** For each of up to 10 competitors (default 5) it takes the top 200 keywords (default) that rank in
   the top 20, plus your own ranking keywords.
5. **Compute the gap.** A keyword is an opportunity if you don't rank for it, or rank below 20. Rows from several
   competitors are grouped by keyword, so a term that three competitors win shows up once with `comps = 3`.
6. **Report.** Sorted by estimated traffic (or volume, or number of competitors).

## Two data sources

| | DataForSEO (real data) | AI fallback (Claude Haiku) |
|---|---|---|
| Competitors | measured from Google results | suggested by the model, each checked by fetching its site |
| Search volume, traffic, difficulty, intent | yes | no (shown as 0 / empty) |
| Your own rankings | yes, so gaps are accurate | not available, every keyword counts as a gap |
| Needs | `DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD` | `ANTHROPIC_API_KEY` |
| Rough cost | about $0.15 to $0.30 per run (unverified) | a few cents of tokens |

`--provider auto` (default) uses DataForSEO when both credentials are set, otherwise the AI fallback. Use the
fallback to try the flow for free-ish; use DataForSEO when the numbers matter.

## Reading the output

| Column | Meaning |
|---|---|
| keyword | the search query |
| volume | monthly Google searches |
| traffic | estimated monthly visits the competitors get from it, summed across competitors |
| best pos | the best position any competitor holds |
| comps | how many of the analyzed competitors rank for it |
| diff | keyword difficulty, 0 to 100 |
| intent | informational, commercial, transactional or navigational |
| you | your current position, `-` if you don't rank at all |

Good first picks: high traffic, low difficulty, several competitors (`comps >= 2`), and `you = -`.

## Setup

Node 20+. No install step is needed to run it (`npm install` only adds the lint tooling).

```bash
cp .env.example .env   # then fill in the keys
```

| Variable | Used for |
|---|---|
| `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | real data: competitors, search volume, traffic, positions |
| `ANTHROPIC_API_KEY` | competitor filter in DataForSEO mode; the whole fallback when DataForSEO is not set |
| `ANTHROPIC_MODEL` | optional, default `claude-haiku-5-5` |

## Usage

```bash
node bin/competitor.js discover --domain example.com            # find and save competitors
node bin/competitor.js analyze  --domain example.com            # keywords + gaps from the saved list
node bin/competitor.js run --domain example.com --country TR --language tr
node bin/competitor.js run --domain example.com --competitors a.com,b.com --format csv --output gaps.csv
```

`discover` lets you review the competitor list before spending credits on keywords. `analyze` reuses it, or takes
`--competitors` to skip discovery entirely. With `--format json|csv` stdout carries only the data; progress goes
to stderr. Results are cached in `.competitor/` for 7 days, so re-running costs nothing.

### Options

| Option | Default | |
|---|---|---|
| `--domain` | required | your site |
| `--competitors a,b` | last discovery | analyze these (max 10) |
| `--exclude a,b` | | extra domains to ignore in discovery |
| `--max-competitors` | 5 | max 10 |
| `--keywords` | 200 | per competitor |
| `--country`, `--language` | from the site's `<html lang>`, else `en`/US | |
| `--provider` | auto | `auto`, `dataforseo`, `ai` |
| `--top` | 25 | rows shown |
| `--sort` | traffic | `traffic`, `volume`, `competitors` |
| `--format`, `--output` | table | `table`, `json`, `csv` |
| `--cache-days`, `--fresh` | 7 | reuse paid results |
| `--timeout`, `--retries` | 60, 3 | |

## Limitations

- **Not verified against live DataForSEO.** The request bodies and response field paths follow the public docs; the
  development account could not get Labs access. `exclude_top_domains` and the field mappings are unconfirmed.
- Cost figures are estimates from DataForSEO's published pricing, unchecked. `Cost` in the output is what the API reports.
- AI fallback mode is a guess: no search volume, traffic or positions (shown as 0), every keyword counts as a gap, and rows are ordered by competitor overlap only.
- DataForSEO traffic and volume are modelled estimates, not Search Console data.
- The site fetch reads only the home page and only public hosts.
- 19 countries are supported (see `src/constants.js`).

## Layout

```
bin/                CLI entry
src/cli/            options, help, .env, main
src/commands/       discover, analyze, run
src/core/           pure logic: gap, judge, locale, cache, store...
src/providers/      dataforseo, anthropic, ai
src/lib/            http, lock, fs, site fetch, profile parser
test/               unit + e2e (against tests-support/mock-server.js)
docs/               architecture, sample output
```

See [docs/architecture.md](docs/architecture.md), [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [LICENSE](LICENSE) (MIT).
