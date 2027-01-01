#!/usr/bin/env node
/**
 * Reference partner browser QA — desktop + optional mobile, phase-scoped screenshots.
 * Usage:
 *   node tests/e2e/capture-reference-qa.mjs --serve-dist
 *   CHROMIUM_PATH=/path/to/chromium node tests/e2e/capture-reference-qa.mjs --serve-dist
 *   RELEASE=1 node tests/e2e/capture-reference-qa.mjs --serve-dist  (via preflight)
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT_DIR = join(ROOT, 'handoff/partner-map-model/reference-visual-qa-screenshots');
const RECEIPT = join(ROOT, 'handoff/partner-map-model/REFERENCE-VISUAL-QA-RECEIPT.json');
const PROD_URL = 'https://navier-atlas.vercel.app';

/** @type {{ slug: string, label: string, paths: { name: string, entry: string, phaseN?: number }[] }[]} */
const TARGETS = [
  {
    slug: 'careem',
    label: 'Careem UAE',
    paths: [
      { name: 'overview', entry: '' },
      { name: 'phase-1', entry: '', phaseN: 1 },
      { name: 'phase-2', entry: '', phaseN: 2 },
      { name: 'phase-3', entry: '', phaseN: 3 },
    ],
  },
  {
    slug: 'noon',
    label: 'Noon UAE',
    paths: [
      { name: 'overview', entry: '' },
      { name: 'phase-1', entry: '', phaseN: 1 },
      { name: 'phase-2', entry: '', phaseN: 2 },
      { name: 'phase-3', entry: '', phaseN: 3 },
    ],
  },
  {
    slug: 'bolt',
    label: 'Bolt UAE market',
    paths: [
      { name: 'market-uae', entry: 'uae' },
      { name: 'market-uae-phase-1', entry: 'uae', phaseN: 1, marketSlug: 'uae' },
      { name: 'market-uae-phase-2', entry: 'uae', phaseN: 2, marketSlug: 'uae' },
    ],
  },
  {
    slug: 'yango',
    label: 'Yango UAE market',
    paths: [
      { name: 'market-uae', entry: 'uae' },
      { name: 'market-uae-phase-1', entry: 'uae', phaseN: 1, marketSlug: 'uae' },
    ],
  },
  {
    slug: 'grab',
    label: 'Grab Singapore',
    paths: [
      { name: 'market-singapore', entry: 'singapore' },
      { name: 'market-singapore-phase-1', entry: 'singapore', phaseN: 1, marketSlug: 'singapore' },
      { name: 'market-singapore-phase-2', entry: 'singapore', phaseN: 2, marketSlug: 'singapore' },
    ],
  },
];

function parseArgs(argv) {
  const out = {
    baseUrl: '',
    password: '',
    serveDist: false,
    port: 8788,
    prod: false,
    mobile: false,
    slugs: [],
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base-url') out.baseUrl = argv[++i];
    else if (argv[i] === '--password') out.password = argv[++i];
    else if (argv[i] === '--serve-dist') out.serveDist = true;
    else if (argv[i] === '--prod') { out.prod = true; out.serveDist = false; out.baseUrl = PROD_URL; }
    else if (argv[i] === '--port') out.port = Number(argv[++i]);
    else if (argv[i] === '--mobile') out.mobile = true;
    else if (argv[i] === '--slug') out.slugs.push(argv[++i]);
  }
  return out;
}

function loadPartnerPassword(slug) {
  const key = `PARTNER_AUTH_${slug.toUpperCase().replace(/-/g, '_')}`;
  if (process.env[key]) return process.env[key];
  const raw = process.env.PARTNER_AUTH_JSON;
  if (!raw) return '';
  try {
    const j = JSON.parse(raw);
    return j[slug] || j.__hub__ || '';
  } catch {
    return '';
  }
}

function startDistServer(port) {
  const dist = join(ROOT, '_dist');
  if (!existsSync(dist)) throw new Error('_dist missing — run build first');
  const child = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: dist,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('dist server start timeout')), 10000);
    child.stderr.on('data', (chunk) => {
      if (String(chunk).includes('Address already in use')) {
        clearTimeout(timer);
        reject(new Error(String(chunk).trim()));
      }
    });
    setTimeout(() => {
      clearTimeout(timer);
      console.log(`[serve] _dist at http://127.0.0.1:${port}`);
      resolve(child);
    }, 500);
  });
}

async function dismissIntro(page) {
  const intro = page.locator('#intro-modal');
  if (await intro.isVisible()) {
    await intro.getByRole('button', { name: /skip to the map/i }).click({ timeout: 30000 });
  }
  await intro.waitFor({ state: 'hidden', timeout: 10000 });
}

async function waitMapReady(page) {
  // The map object and ROUTES exist before the load event adds the route layers.
  await page.waitForFunction(
    () => !!(window.map?.getZoom && document.querySelector('#map canvas')
      && Array.isArray(window.ROUTES) && window.ROUTES.length
      && window.map.getSource('routes') && window.map.getLayer('route-p2')),
    null, { timeout: 90000 },
  );
}

async function waitForRenderedMap(page) {
  await page.waitForFunction(
    () => window.map.loaded() && !window.map.isMoving() && window.map.areTilesLoaded(),
    null, { timeout: 60000 },
  );
}

async function focusPhase(page, phaseN, { marketSlug } = {}) {
  if (!phaseN) return;
  await page.evaluate(({ n, market }) => {
    const slug = window.__PARTNER_BUILD__ || PARTNER_ACTIVE?.slug;
    const partner = slug ? window.PARTNERS?.[slug] : null;
    if (!partner) throw new Error('Missing partner context for '+slug);
    if (market && partner.markets && typeof openHubMarket === 'function') {
      const mk = partner.markets.find((m) => m.slug === market);
      if (!mk) throw new Error('Missing market: ' + market);
      openHubMarket(partner, mk, false);
    } else if (typeof startPartnerCarousel === 'function') {
      if (!_CARO) startPartnerCarousel(partner);
    }
    showPhase(n - 1);
  }, { n: phaseN, market: marketSlug || '' });
  await page.waitForFunction(
    (n) => {
      // These are top-level let bindings, not window properties.
      const ch = _CARO?.chapters?.[_CARO.i];
      return _activePhaseN === n && ch?.kind === 'phase' && (ch.phase?.n ?? ch.phaseIndex + 1) === n;
    },
    phaseN,
    { timeout: 30000 },
  );
  await page.waitForTimeout(2000);
}

async function captureView(browser, { slug, name, url, password, outPath, viewport, phaseN, marketSlug }) {
  const context = await browser.newContext({
    viewport,
    reducedMotion: 'reduce',
    httpCredentials: password ? { username: 'navier', password } : undefined,
  });
  const page = await context.newPage();
  if (process.env.MAP_ASSET_FIXTURE && new URL(url).hostname === '127.0.0.1') {
    await (await import(process.env.MAP_ASSET_FIXTURE)).replay(page);
  }
  page.setDefaultTimeout(120000);
  try {
    const failures = [];
    page.on('requestfailed', (req) => failures.push(`${req.url()} :: ${req.failure()?.errorText || 'failed'}`));
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await waitMapReady(page);
    await dismissIntro(page);
    await focusPhase(page, phaseN, { marketSlug });
    await dismissIntro(page);
    await page.evaluate(() => document.body.classList.add('panel-hidden'));
    await page.waitForTimeout(2000);
    await waitForRenderedMap(page);
    await page.locator('#intro-modal').waitFor({ state: 'hidden', timeout: 10000 });
    await page.locator('#map').screenshot({ path: outPath, type: 'png' });
    const meta = await page.evaluate(() => ({
      routes: (window.ROUTES || []).length,
      phaseN: _activePhaseN ?? null,
      partner: PARTNER_ACTIVE?.slug || null,
      visibleRoutes: new Set(window.map.queryRenderedFeatures({ layers: ['route-p2', 'route-qlr'] }).map(f => f.properties.id)).size,
    }));
    if (meta.partner !== slug || !meta.visibleRoutes || (phaseN != null && meta.phaseN !== phaseN)) {
      throw new Error('Missing routes or unexpected partner or phase in screenshot: ' + JSON.stringify(meta));
    }
    return {
      slug,
      name,
      url,
      status: 'ok',
      outPath,
      ...meta,
      requestedPhaseN: phaseN ?? null,
      failures: failures.slice(0, 3),
    };
  } catch (err) {
    return { slug, name, url, status: 'error', error: String(err?.message || err), outPath };
  } finally {
    await context.close();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let server = null;
  let baseUrl = args.baseUrl;
  if (args.serveDist && !args.baseUrl) {
    server = await startDistServer(args.port);
    baseUrl = `http://127.0.0.1:${args.port}`;
  } else if (!baseUrl) {
    baseUrl = PROD_URL;
  }

  const targets = args.slugs.length
    ? TARGETS.filter((t) => args.slugs.includes(t.slug))
    : TARGETS;

  mkdirSync(OUT_DIR, { recursive: true });
  const viewports = [
    { label: 'desktop', size: { width: 1920, height: 1080 } },
  ];
  if (args.mobile) {
    viewports.push({ label: 'mobile', size: { width: 390, height: 844 } });
  }

  // Prefer bundled Playwright Chromium; fall back to system Chrome when browsers
  // aren't installed (CDN install can hang/timeout on restricted networks).
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    });
  } catch (launchErr) {
    if (process.env.CHROMIUM_PATH) throw launchErr;
    console.warn('[qa] bundled Chromium missing — falling back to channel: chrome', launchErr?.message || launchErr);
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
  }
  const results = [];
  try {
    for (const target of targets) {
      const password = args.password || loadPartnerPassword(target.slug);
      for (const vp of viewports) {
        for (const path of target.paths) {
          const file = `${target.slug}-${path.name}${vp.label === 'mobile' ? '-mobile' : ''}.png`;
          const outPath = join(OUT_DIR, file);
          const entry = path.entry ? `/${path.entry}/` : '/';
          const url = `${baseUrl.replace(/\/$/, '')}/${target.slug}${entry}`;
          results.push(await captureView(browser, {
            slug: target.slug,
            name: `${path.name}-${vp.label}`,
            url,
            password,
            outPath,
            viewport: vp.size,
            phaseN: path.phaseN,
            marketSlug: path.marketSlug,
          }));
          const captured = results.at(-1);
          console.log('[qa]', captured.slug, captured.name, captured.status,
            captured.error?.slice(0, 150) || (captured.visibleRoutes + ' apparent routes'));
        }
      }
    }
  } finally {
    await browser.close();
    if (server) server.kill('SIGTERM');
  }

  const failed = results.filter((r) => r.status !== 'ok');
  const prodAttempted = args.prod;
  const receipt = {
    browser_qa_at: new Date().toISOString(),
    deploy_url: PROD_URL,
    prod_capture_attempted: prodAttempted,
    prod_capture_note: prodAttempted
      ? 'Live prod URL with Basic auth (requires PARTNER_AUTH_JSON or per-slug env)'
      : '_dist artifact (byte-identical to Vercel deploy)',
    capture_base_url: baseUrl,
    screenshot_dir: OUT_DIR,
    screenshots: results,
    browser_gate_pass: failed.length === 0,
    targets: targets.map((t) => t.slug),
    viewports: viewports.map((v) => v.label),
  };
  writeFileSync(RECEIPT, JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify({ browser_gate_pass: receipt.browser_gate_pass, total: results.length, failed: failed.length }, null, 2));
  if (failed.length) {
    console.error(JSON.stringify(failed, null, 2));
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });