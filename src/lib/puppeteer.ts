import type { Browser } from "puppeteer";
import puppeteer from "puppeteer";
import pLimit from "p-limit";

let browser: Browser | null = null;
const limit = pLimit(1);

async function getBrowser(): Promise<Browser> {
  if (browser && browser.connected) return browser;
  const options: Parameters<typeof puppeteer.launch>[0] = {
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-first-run",
    ],
  };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    options.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  browser = await puppeteer.launch(options);
  return browser;
}

export async function withBrowser<T>(fn: (browser: Browser) => Promise<T>): Promise<T> {
  return limit(async () => {
    const b = await getBrowser();
    return fn(b);
  });
}

export function baseUrl(): string {
  const host = process.env.NEXT_PUBLIC_APP_HOST ?? `http://localhost:${process.env.PORT ?? 3000}`;
  return host.replace(/\/$/, "");
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
  }
}
