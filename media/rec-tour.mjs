// Records the video tour: the landing page, then the workspace, both studios and transcription, signed in.
// Usage: ABSAT_EMAIL=<user> ABSAT_PASSWORD_FILE=<file with a PASSWORD= line> node rec-tour.mjs [base-url]
// The password is read from that file and never printed. Writes vid/<id>.webm and vid/marks.json;
// cut.sh then makes media/videos/*.mp4 and the README's GIFs from it.
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const EMAIL = process.env.ABSAT_EMAIL;
const pwFile = process.env.ABSAT_PASSWORD_FILE;
if (!EMAIL || !pwFile) throw new Error('set ABSAT_EMAIL and ABSAT_PASSWORD_FILE');
const password = fs.readFileSync(pwFile, 'utf8').match(/^PASSWORD=(.*)$/m)[1].trim();
// The studios draw with WebGPU when it is there.
const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu'] });
const W = 1440, H = 900;
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'dark', recordVideo: { dir: 'vid', size: { width: W, height: H } } });
await ctx.addInitScript(() => { localStorage.setItem('mpp_theme', 'dark'); localStorage.setItem('mpp_lang', 'fr'); });
const page = await ctx.newPage();
const t0 = Date.now();
const marks = [];
const mark = (name) => { marks.push([name, (Date.now() - t0) / 1000]); };
const hide = () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {});
const glide = (to, ms) => page.evaluate(([to, ms]) => new Promise((res) => {
  const from = scrollY, start = performance.now();
  const step = (now) => { const k = Math.min(1, (now - start) / ms); const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; scrollTo(0, from + (to - from) * e); k < 1 ? requestAnimationFrame(step) : res(); };
  requestAnimationFrame(step);
}), [to, ms]);
const yOf = (id) => page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top + scrollY, id);

// Landing
await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await hide();
await page.waitForTimeout(800);
mark('landing');
await page.waitForTimeout(2600);
for (const id of ['features', 'how']) { await glide(await yOf(id) - 40, 1800); await page.waitForTimeout(900); }
await glide(await yOf('how') + 2600, 3200); await page.waitForTimeout(400);
for (const id of ['templates', 'why', 'faq']) { await glide(await yOf(id) - 40, 2200); await page.waitForTimeout(1100); }
await page.locator('#faq button').nth(1).click(); await page.waitForTimeout(1200);
await glide(await yOf('contact') - 20, 1800); await page.waitForTimeout(1600);
mark('landing-end');

// Sign in, workspace
await page.goto(BASE + '/login'); await hide();
await page.fill('#email', EMAIL); await page.fill('#password', password); await page.keyboard.press('Enter');
await page.waitForURL((u) => !u.pathname.startsWith('/login'));
await page.goto(BASE + '/workspace', { waitUntil: 'networkidle' }).catch(() => {}); await hide();
await page.waitForTimeout(1500);
mark('workspace');
await page.mouse.move(700, 300, { steps: 20 }); await page.waitForTimeout(800);
await page.mouse.move(1290, 380, { steps: 25 }); await page.waitForTimeout(900);
await glide(500, 1600); await page.waitForTimeout(1200);
mark('workspace-end');

// Video studio
await page.goto(BASE + '/video-editor', { waitUntil: 'networkidle' }).catch(() => {}); await hide();
await page.waitForTimeout(25000);
await page.mouse.click(Math.round(738 * W / 1600), Math.round(853 * H / 1000));
await page.waitForTimeout(15000);
mark('video');
await page.mouse.move(700, 700, { steps: 20 }); await page.keyboard.press('Space');
await page.waitForTimeout(5000); await page.keyboard.press('Space'); await page.waitForTimeout(600);
mark('video-end');

// Photo studio with an image
await page.goto(BASE + '/editor', { waitUntil: 'networkidle' }).catch(() => {}); await hide();
await page.waitForTimeout(30000);
const fc = page.waitForEvent('filechooser', { timeout: 15000 }).catch(() => null);
await page.mouse.click(720, 450); await page.keyboard.press('Meta+o');
const ch = await fc; if (ch) await ch.setFiles(new URL('./sample.png', import.meta.url).pathname);
await page.waitForTimeout(5000);
await page.mouse.move(1100, 880); await page.waitForTimeout(500);
mark('photo');
await page.mouse.move(25, 300, { steps: 20 }); await page.waitForTimeout(900);
await page.mouse.move(700, 450, { steps: 25 }); await page.waitForTimeout(1500);
mark('photo-end');

// Transcription
await page.goto(BASE + '/transcription', { waitUntil: 'networkidle' }).catch(() => {}); await hide();
await page.waitForTimeout(1200);
mark('tr');
await page.mouse.move(720, 500, { steps: 25 }); await page.waitForTimeout(2600);
mark('tr-end');
const v = page.video();
await ctx.close();
fs.writeFileSync('vid/marks.json', JSON.stringify(marks));
console.log(await v.path(), JSON.stringify(marks));
await browser.close();
