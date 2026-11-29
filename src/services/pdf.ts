import fs from 'fs';
import puppeteer, { type Browser } from 'puppeteer-core';

/**
 * Headless HTML→PDF rendering via puppeteer-core driving a system-installed
 * Chromium browser (Chrome or Edge). We use puppeteer-core (no bundled
 * Chromium download) and locate the browser at runtime, so no ~150MB install
 * step is required. The browser instance is launched lazily and reused across
 * requests.
 */

const CHROME_CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  // Windows
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  // macOS
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  // Linux
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/usr/bin/microsoft-edge',
];

function resolveBrowserPath(): string {
  for (const candidate of CHROME_CANDIDATES) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    'No Chromium-based browser found for PDF rendering. Set PUPPETEER_EXECUTABLE_PATH to a Chrome/Edge executable.'
  );
}

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  const existing = await browserPromise?.catch(() => null);
  if (existing && existing.connected) return existing;
  browserPromise = puppeteer.launch({
    executablePath: resolveBrowserPath(),
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  return browserPromise;
}

/** Render a full HTML document to an A4 PDF and return the bytes. */
export async function renderHtmlToPdf(html: string): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const bytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' },
    });
    return Buffer.from(bytes);
  } finally {
    await page.close();
  }
}

/** Close the shared browser (used on graceful shutdown). */
export async function closeBrowser(): Promise<void> {
  const b = await browserPromise?.catch(() => null);
  if (b && b.connected) await b.close();
  browserPromise = null;
}
