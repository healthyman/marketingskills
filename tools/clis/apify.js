#!/usr/bin/env node

const API_TOKEN = process.env.APIFY_API_TOKEN
const BASE_URL = 'https://api.apify.com/v2'

if (!API_TOKEN) {
  console.error(JSON.stringify({ error: 'APIFY_API_TOKEN environment variable required' }))
  process.exit(1)
}

function parseArgs(args) {
  const result = { _: [] }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg.startsWith('--')) {
      const key = arg.slice(2)
      const next = args[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        result[key] = next
        i++
      } else {
        result[key] = true
      }
    } else {
      result._.push(arg)
    }
  }
  return result
}

const args = parseArgs(process.argv.slice(2))

async function api(method, path, { query, body } = {}) {
  const url = new URL(`${BASE_URL}${path}`)
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, v)
    }
  }
  if (args['dry-run']) {
    return { _dry_run: true, method, url: url.toString(), headers: { Authorization: 'Bearer ***', 'Content-Type': 'application/json' }, body: body || undefined }
  }
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    return { status: res.status, body: text }
  }
}

function readInput(raw) {
  if (!raw) return undefined
  const jsonText = raw.startsWith('@') ? require('fs').readFileSync(raw.slice(1), 'utf8') : raw
  return JSON.parse(jsonText)
}

const [resource, action] = args._

async function main() {
  let result

  switch (`${resource} ${action}`) {
    case 'actors search': {
      const query = args.query
      if (!query) { result = { error: '--query required' }; break }
      result = await api('GET', '/store', { query: { search: query, limit: args.limit || '20', category: args.category, offset: args.offset } })
      break
    }

    case 'actors get': {
      const actor = args.actor
      if (!actor) { result = { error: '--actor required (id or username~actor-name)' }; break }
      result = await api('GET', `/acts/${encodeURIComponent(actor)}`)
      break
    }

    case 'actors list': {
      result = await api('GET', '/acts', { query: { limit: args.limit || '50', offset: args.offset } })
      break
    }

    case 'runs start': {
      const actor = args.actor
      if (!actor) { result = { error: '--actor required (id or username~actor-name)' }; break }
      const input = readInput(args.input) || {}
      result = await api('POST', `/acts/${encodeURIComponent(actor)}/runs`, { body: input })
      break
    }

    case 'runs sync': {
      const actor = args.actor
      if (!actor) { result = { error: '--actor required (id or username~actor-name)' }; break }
      const input = readInput(args.input) || {}
      result = await api('POST', `/acts/${encodeURIComponent(actor)}/run-sync-get-dataset-items`, {
        query: { limit: args.limit, fields: args.fields, clean: args.clean ? 'true' : undefined },
        body: input,
      })
      break
    }

    case 'runs get': {
      const run = args.run
      if (!run) { result = { error: '--run required (run id)' }; break }
      result = await api('GET', `/actor-runs/${run}`)
      break
    }

    case 'runs abort': {
      const run = args.run
      if (!run) { result = { error: '--run required (run id)' }; break }
      result = await api('POST', `/actor-runs/${run}/abort`)
      break
    }

    case 'datasets items': {
      const dataset = args.dataset
      if (!dataset) { result = { error: '--dataset required (dataset id)' }; break }
      result = await api('GET', `/datasets/${dataset}/items`, {
        query: {
          limit: args.limit || '20',
          offset: args.offset,
          fields: args.fields,
          omit: args.omit,
          clean: args.clean ? 'true' : undefined,
          desc: args.desc ? 'true' : undefined,
          format: args.format,
        },
      })
      break
    }

    case 'kv get': {
      const store = args.store
      const key = args.key
      if (!store || !key) { result = { error: '--store and --key required' }; break }
      result = await api('GET', `/key-value-stores/${store}/records/${encodeURIComponent(key)}`)
      break
    }

    default:
      result = {
        error: 'Unknown command',
        usage: {
          'actors search': 'actors search --query <text> [--category <category>] [--limit <n>] [--offset <n>]',
          'actors get': 'actors get --actor <id|username~actor-name>',
          'actors list': 'actors list [--limit <n>] [--offset <n>]',
          'runs start': 'runs start --actor <id|username~actor-name> --input <json|@file.json>',
          'runs sync': 'runs sync --actor <id|username~actor-name> --input <json|@file.json> [--limit <n>] [--fields a,b,c] [--clean]',
          'runs get': 'runs get --run <runId>',
          'runs abort': 'runs abort --run <runId>',
          'datasets items': 'datasets items --dataset <datasetId> [--limit <n>] [--offset <n>] [--fields a,b,c] [--omit a,b] [--clean] [--desc] [--format json|csv|xlsx]',
          'kv get': 'kv get --store <storeId> --key <key>',
          options: '--dry-run (preview request without sending)',
        },
      }
  }

  console.log(JSON.stringify(result, null, 2))
}

main().catch(err => {
  console.error(JSON.stringify({ error: err.message }))
  process.exit(1)
})
