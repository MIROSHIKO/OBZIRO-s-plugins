import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { deflateRawSync } from 'node:zlib'

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (c ^ 0xffffffff) >>> 0
}

function createZipBuffer(entries) {
  const locals = []
  const centrals = []
  let offset = 0

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8')
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data)
    const compressed = deflateRawSync(raw, { level: 9 })
    const crc = crc32(raw)

    const local = Buffer.alloc(30 + nameBuf.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4) // version needed
    local.writeUInt16LE(0, 6) // flags
    local.writeUInt16LE(8, 8) // deflate
    local.writeUInt16LE(0, 10) // mod time
    local.writeUInt16LE(0, 12) // mod date
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    nameBuf.copy(local, 30)
    locals.push(local, compressed)

    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt16LE(0, 12)
    central.writeUInt16LE(0, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)
    centrals.push(central)

    offset += local.length + compressed.length
  }

  const centralSize = centrals.reduce((sum, b) => sum + b.length, 0)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralSize, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([...locals, ...centrals, eocd])
}

const INDEX_FORMAT = 1
const ROOT = process.cwd()
const PLUGINS_DIR = join(ROOT, 'plugins')
const OUT_DIR = resolve(process.env.OUT_DIR || join(ROOT, 'dist-valenced'))
const POOL_DIR = join(OUT_DIR, 'pool')
const rawBaseUrl = (
  process.env.PAGES_BASE_URL || 'https://miroshiko.github.io/OBZIRO-s-plugins'
).replace(/\/+$/, '')
const parsedBase = new URL(rawBaseUrl)
parsedBase.hostname = parsedBase.hostname.toLowerCase()
const BASE_URL = parsedBase.toString().replace(/\/+$/, '')

const repoConfigPath = join(ROOT, 'repo.config.json')
const repoConfig = existsSync(repoConfigPath)
  ? JSON.parse(readFileSync(repoConfigPath, 'utf8'))
  : { name: "OBZIRO's Plugins", description: 'Valenced Mobile plugin repository', channels: {} }

function findEntry(pluginDir) {
  const candidates = [
    'js/index.ts',
    'js/index.tsx',
    'js/index.js',
    'js/index.jsx',
    'src/index.ts',
    'src/index.tsx',
    'src/index.js',
    'src/index.jsx',
    'index.ts',
    'index.tsx',
    'index.js',
    'index.jsx',
  ]
  for (const rel of candidates) {
    const full = join(pluginDir, rel)
    if (existsSync(full)) return full
  }
  return null
}

function normalizeDependencies(deps) {
  const normalized = {}
  for (const [depId, spec] of Object.entries(deps || {})) {
    if (typeof spec === 'string') {
      normalized[depId] = { version: spec }
    } else if (spec && typeof spec === 'object') {
      normalized[depId] = {
        ...(spec.version ? { version: spec.version } : {}),
        ...(typeof spec.optional === 'boolean' ? { optional: spec.optional } : {}),
      }
    }
  }
  return normalized
}

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(POOL_DIR, { recursive: true })

const pluginsOutput = {}
const builtSummary = []

if (existsSync(PLUGINS_DIR)) {
  const entries = readdirSync(PLUGINS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))

  for (const dir of entries) {
    const pluginDir = join(PLUGINS_DIR, dir.name)
    const manifestPath = join(pluginDir, 'manifest.json')
    if (!existsSync(manifestPath)) continue

    const rawManifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const id = rawManifest.id
    const version = rawManifest.version
    if (!id || !version) {
      throw new Error(`${manifestPath}: missing required id or version`)
    }

    const entry = findEntry(pluginDir)
    if (!entry) {
      console.log(`Skipping ${id}: no JS entry file found`)
      continue
    }

    const stageDir = join(OUT_DIR, '.stage', `${id}@${version}`)
    mkdirSync(stageDir, { recursive: true })

    // Bundle plugin JS entry into index.js using esbuild (IIFE format matching Valenced runtime)
    const scriptName = rawManifest.dist?.script || 'index.js'
    const outJs = join(stageDir, scriptName)
    const esbuildBin = process.env.ESBUILD_BIN || join(ROOT, 'node_modules/esbuild/bin/esbuild')
    const esbuildArgs = [
      entry,
      '--bundle',
      '--format=cjs',
      '--platform=neutral',
      '--target=es2020',
      '--minify',
      `--outfile=${outJs}`,
    ]
    if (esbuildBin.endsWith('.js') || esbuildBin.endsWith('.mjs') || esbuildBin.endsWith('bin/esbuild')) {
      execFileSync(esbuildBin, esbuildArgs, { stdio: 'inherit' })
    } else {
      execFileSync(process.execPath, [esbuildBin, ...esbuildArgs], { stdio: 'inherit' })
    }

    const manifest = {
      format: 1,
      ...rawManifest,
      dependencies: normalizeDependencies(rawManifest.dependencies),
      dist: {
        ...rawManifest.dist,
        script: scriptName,
      },
    }
    const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
    const rawScript = readFileSync(outJs, 'utf8')
    // Emit the exact Module-shaped IIFE Valenced's plugin loader expects:
    // (function(e){ Object.defineProperty(e, Symbol.toStringTag, { value: "Module" }); ... return e; })({})
    const wrappedScript = `(function(exports){var module={exports:exports};${rawScript}\nif(module.exports&&typeof module.exports==="object"&&!(Symbol.toStringTag in module.exports)){Object.defineProperty(module.exports,Symbol.toStringTag,{value:"Module"});}\nreturn module.exports;})({});\n`
    const scriptBytes = Buffer.from(wrappedScript, 'utf8')

    const zipName = `${id}@${version}.zip`
    const zipPath = join(POOL_DIR, zipName)
    const zipBytes = createZipBuffer([
      { name: 'manifest.json', data: manifestBytes },
      { name: scriptName, data: scriptBytes },
    ])
    writeFileSync(zipPath, zipBytes)
    const sha256 = createHash('sha256').update(zipBytes).digest('hex')
    const url = `${BASE_URL}/pool/${zipName}`

    const channels = {
      latest: version,
      ...(repoConfig.channels?.[id] || {}),
    }

    pluginsOutput[id] = {
      name: manifest.name,
      description: manifest.description || '',
      author: manifest.author || '',
      ...(Array.isArray(manifest.contributors) && manifest.contributors.length
        ? { contributors: manifest.contributors }
        : {}),
      ...(manifest.icon ? { icon: manifest.icon } : {}),
      channels,
      versions: {
        [version]: {
          url,
          sha256,
          size: zipBytes.length,
          dependencies: manifest.dependencies,
        },
      },
    }

    builtSummary.push({ id, name: manifest.name, version, zipName, sha256, size: zipBytes.length })
    console.log(`Built ${zipName} (${zipBytes.length} bytes, sha256: ${sha256.slice(0, 12)}...)`)
  }
}

rmSync(join(OUT_DIR, '.stage'), { recursive: true, force: true })

const indexJson = {
  format: INDEX_FORMAT,
  name: repoConfig.name || "OBZIRO's Plugins",
  description: repoConfig.description || 'Clean, lightweight plugins for Valenced Mobile by MIROSHIKO.',
  ...(repoConfig.icon ? { icon: repoConfig.icon } : {}),
  plugins: pluginsOutput,
}

writeFileSync(join(OUT_DIR, 'index.json'), `${JSON.stringify(indexJson, null, 2)}\n`)
writeFileSync(join(OUT_DIR, '.nojekyll'), '')

const indexUrl = `${BASE_URL}/index.json`
const listItems = builtSummary
  .map(
    p =>
      `<li class="card"><div class="row"><strong>${p.name}</strong><span class="ver">v${p.version}</span></div><div class="id">${p.id}</div><div class="meta">${p.zipName} · ${p.size} bytes · sha256: <code>${p.sha256.slice(0, 16)}…</code></div></li>`
  )
  .join('\n')

writeFileSync(
  join(OUT_DIR, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${indexJson.name}</title>
  <style>
    body{margin:0;background:#0e1015;color:#e6e8ef;font-family:system-ui,-apple-system,sans-serif;line-height:1.6}
    main{max-width:720px;margin:48px auto;padding:0 20px}
    h1{margin:0 0 8px;font-size:28px}
    p{color:#9ca3b5;margin:0 0 24px}
    .box{background:#151821;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:16px;margin-bottom:24px}
    .url{display:block;background:#0b0d12;padding:10px 12px;border-radius:8px;font-family:ui-monospace,monospace;font-size:13px;color:#a5b4fc;overflow-x:auto;margin-top:8px}
    ul{list-style:none;padding:0;margin:0;display:grid;gap:12px}
    .card{background:#151821;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:14px 16px}
    .row{display:flex;justify-content:space-between;align-items:center}
    .ver{font-family:ui-monospace,monospace;font-size:12px;color:#4ade80}
    .id,.meta{font-family:ui-monospace,monospace;font-size:12px;color:#8f96a8;margin-top:4px}
  </style>
</head>
<body>
  <main>
    <h1>${indexJson.name}</h1>
    <p>${indexJson.description}</p>
    <div class="box">
      <strong>Repository URL for Valenced Mobile:</strong>
      <code class="url">${indexUrl}</code>
    </div>
    <ul>${listItems}</ul>
  </main>
</body>
</html>
`
)

console.log(`Generated ${join(OUT_DIR, 'index.json')} with ${builtSummary.length} plugin(s).`)
