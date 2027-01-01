const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createApp } = require("../server");
const { createOgImageGenerator, decodePng } = require("../src/utils/ogImage");
const { renderIndexHtml } = require("../src/utils/inviteHtml");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const INDEX_HTML = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");

test("renderInviteOgImage returns valid 1200x630 PNG and rejects invalid codes", () => {
  const { renderInviteOgImage } = createOgImageGenerator(PUBLIC_DIR);
  const pngA = renderInviteOgImage("482913", "pl");
  const pngB = renderInviteOgImage("057168", "pl");
  assert.ok(Buffer.isBuffer(pngA));
  assert.ok(Buffer.isBuffer(pngB));
  assert.notEqual(Buffer.compare(pngA, pngB), 0);

  const decoded = decodePng(pngA);
  assert.equal(decoded.width, 1200);
  assert.equal(decoded.height, 630);

  assert.equal(renderInviteOgImage("12345"), null);
  assert.equal(renderInviteOgImage("abcdef"), null);
  assert.equal(renderInviteOgImage("../etc"), null);
});

test("renderIndexHtml injects invite meta tags only for valid 6-digit codes", () => {
  assert.equal(renderIndexHtml(INDEX_HTML, { code: "" }), INDEX_HTML);
  assert.equal(renderIndexHtml(INDEX_HTML, { code: "12ab" }), INDEX_HTML);

  const pl = renderIndexHtml(INDEX_HTML, { code: "482913", lang: "pl" });
  assert.match(pl, /og:image" content="https:\/\/impostor\.pingwiniasty\.pl\/og-image\/482913\.png"/);
  assert.match(pl, /og:title" content="Impostor • Dołącz do gry \(482 913\)"/);
  assert.match(pl, /og:url" content="https:\/\/impostor\.pingwiniasty\.pl\/\?code=482913"/);
  assert.match(pl, /twitter:image" content="https:\/\/impostor\.pingwiniasty\.pl\/og-image\/482913\.png"/);

  const en = renderIndexHtml(INDEX_HTML, { code: "057168", lang: "en" });
  assert.match(en, /og:image" content="https:\/\/impostor\.pingwiniasty\.pl\/og-image\/057168\.png\?lang=en"/);
  assert.match(en, /og:title" content="Impostor • Join game \(057 168\)"/);
});

test("HTTP routes serve dynamic OG meta and PNG image", async () => {
  const instance = createApp({ dbPath: ":memory:" });
  await new Promise((resolve) => instance.server.listen(0, "127.0.0.1", resolve));
  const { port } = instance.server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const htmlRes = await fetch(`${base}/?code=482913`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /\/og-image\/482913\.png/);

    const defaultRes = await fetch(`${base}/`);
    assert.equal(defaultRes.status, 200);
    const defaultHtml = await defaultRes.text();
    assert.match(defaultHtml, /\/og-image\.png"/);

    const imgRes = await fetch(`${base}/og-image/482913.png`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get("content-type"), "image/png");
    const bytes = Buffer.from(await imgRes.arrayBuffer());
    assert.equal(decodePng(bytes).width, 1200);

    const badRes = await fetch(`${base}/og-image/invalid.png`);
    assert.equal(badRes.status, 404);
  } finally {
    await new Promise((resolve) => instance.server.close(resolve));
    instance.db.close();
  }
});
