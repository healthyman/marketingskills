# Apify

Marketplace of 5,000+ pre-built cloud scrapers ("Actors") for extracting structured data from e-commerce sites, marketplaces, social platforms, maps, and search engines — without writing scraper code. Each Actor takes JSON input, runs in the cloud, and produces a structured dataset as output.

## Capabilities

| Integration | Available | Notes |
|-------------|-----------|-------|
| API | ✓ | REST API for running Actors and reading results |
| MCP | ✓ | Official Apify MCP server (Actor discovery, run, fetch results) |
| CLI | [✓](../clis/apify.js) | Wraps runs, datasets, and Actor discovery |
| SDK | ✓ | `apify-client` (Python, JS/TS) |

## Authentication

- **Type**: API Token
- **Header**: `Authorization: Bearer {token}`
- **Get token**: Apify Console → Settings → Integrations → API tokens (https://console.apify.com/account/integrations)

## Endpoints

Base URL: `https://api.apify.com/v2`

| Endpoint | Purpose |
|----------|---------|
| `GET /store` | Search the Apify Store for public Actors |
| `GET /acts/{actorId}` | Get Actor details (input schema, stats) |
| `POST /acts/{actorId}/runs` | Start an Actor run asynchronously |
| `POST /acts/{actorId}/run-sync-get-dataset-items` | Run an Actor and get dataset items back in one call (best for short scrapes) |
| `GET /actor-runs/{runId}` | Get run status, stats, and storage IDs |
| `POST /actor-runs/{runId}/abort` | Abort a running Actor |
| `GET /datasets/{datasetId}/items` | Fetch the structured output of a run (paginated, JSON/CSV/XLSX) |
| `GET /key-value-stores/{storeId}/records/{key}` | Fetch a single stored record (e.g. `INPUT`, `RUN_SUMMARY`) |

## Common Agent Operations

### Find an Actor for a job

```bash
node tools/clis/apify.js actors search --query "shopify product scraper"
```

### Run an Actor synchronously (small jobs)

```bash
node tools/clis/apify.js runs sync \
  --actor trovevault/shopify-products-scraper \
  --input '{"startUrls":[{"url":"https://competitor-store.com"}],"maxItems":500}' \
  --limit 500
```

### Run an Actor async, then poll and fetch results (large jobs)

```bash
node tools/clis/apify.js runs start --actor trovevault/shopify-products-scraper \
  --input '{"startUrls":[{"url":"https://competitor-store.com"}]}'
# -> returns { data: { id: runId, defaultDatasetId } }

node tools/clis/apify.js runs get --run <runId>
# -> poll until status is SUCCEEDED

node tools/clis/apify.js datasets items --dataset <defaultDatasetId> --clean --limit 100
```

### Read results from a Console URL

Run pages in the Apify Console (`console.apify.com/actors/{actorId}/runs/{runId}#output`) map directly to API calls:

```bash
node tools/clis/apify.js runs get --run <runId>
node tools/clis/apify.js datasets items --dataset <datasetId> --clean
```

## Worked Example: Shopify Competitor Product Audit

[`trovevault/shopify-products-scraper`](https://apify.com/trovevault/shopify-products-scraper) pulls a full product catalog off any public Shopify storefront (title, price, compare-at price, variants, options, images, vendor, tags, stock status) without needing store API access.

```bash
node tools/clis/apify.js runs sync \
  --actor trovevault/shopify-products-scraper \
  --input '{"startUrls":[{"url":"https://competitor-store.com"}]}' \
  --clean --limit 1000
```

Output fields worth pulling into a pricing/assortment model: `title`, `priceMin`, `priceMax`, `compareAtPrice`, `onSale`, `available`, `fullyOutOfStock`, `productType`, `vendor`, `tags`, `variants[].price`, `variants[].sku`, `variants[].available`.

Agent use cases for this Actor:
- **Competitor price benchmarking** — diff `priceMin`/`compareAtPrice` across a competitor's catalog on a schedule to catch promo cadence and discount depth.
- **Assortment gap analysis** — compare `productType`/`tags`/`vendor` distribution against your own catalog to spot categories a competitor covers that you don't.
- **Stock-out signal** — `available` / `fullyOutOfStock` flags reveal when a competitor is out of a SKU, a short-lived window to bid harder on that keyword or run a comparison ad.

## Key Parameters

- **Actor ID format**: `{username}/{actor-name}` (e.g. `trovevault/shopify-products-scraper`) or the internal Actor ID (e.g. `dsYHmuqeHvtR7NYxx`)
- **Input**: JSON object matching the Actor's input schema — call `actors get --actor <id>` to inspect it before running
- **run-sync-get-dataset-items**: Blocks until the run finishes and returns dataset rows directly — has a request timeout (~5 min), so use `runs start` + poll for long-running scrapes
- **`--clean`** on dataset reads: drops empty fields and hidden (`#`-prefixed) fields — usually what you want for agent consumption
- **Dataset pagination**: use `--limit`/`--offset` on `datasets items`; large datasets (500+ items) should be paged rather than pulled in one call

## When to Use

- **Competitor e-commerce monitoring** — Shopify, Amazon, and other marketplace scrapers for pricing, assortment, and review tracking without building a scraper
- **Lead list building from public directories** — maps, business listings, and social profile scrapers
- **Social content research** — Actors covering Instagram, TikTok, and YouTube for content/creator research
- **One-off structured extraction** — when a target site isn't worth writing a custom scraper for and an off-the-shelf Actor already covers it

Apify is the right tool specifically for scraping the **platforms that host prospects/competitors** (marketplaces, directories, social networks, Amazon, Shopify storefronts) — the opposite use case from `firecrawl`/`browserbase`, which are for extracting a **single business's own site**. Check the Apify Store first; a relevant Actor usually already exists before building anything custom.

## Rate Limits

- Governed by your Apify plan's concurrent Actor runs and monthly compute units (not a simple requests/sec limit)
- `run-sync-get-dataset-items` counts against the same compute-unit budget as `runs start`
- See https://apify.com/pricing for plan limits

## Relevant Skills

- market-lens-v2
- competitor-profiling
- competitor-alternatives
- amazon-listing-analyzer-pro
- pricing-elasticity-manual-v3
