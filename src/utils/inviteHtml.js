const { VALID_CODE_RE } = require("./ogImage");

const DEFAULT_BASE_URL = "https://impostor.pingwiniasty.pl";

function escapeHtmlAttr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function replaceMetaContent(html, attrName, attrValue, content) {
  const safeContent = escapeHtmlAttr(content);
  const pattern = new RegExp(`(<meta\\s+[^>]*${attrName}="${attrValue}"[^>]*content=")[^"]*("[^>]*>)`, "i");
  return html.replace(pattern, `$1${safeContent}$2`);
}

function renderIndexHtml(template, { code, lang = "pl", baseUrl = DEFAULT_BASE_URL } = {}) {
  const cleanCode = typeof code === "string" ? code.replace(/\D/g, "") : "";
  if (!VALID_CODE_RE.test(cleanCode)) {
    return template;
  }
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const formattedCode = `${cleanCode.slice(0, 3)} ${cleanCode.slice(3)}`;
  const isEn = lang === "en";
  const imageSuffix = isEn ? "?lang=en" : "";
  const imageUrl = `${cleanBase}/og-image/${cleanCode}.png${imageSuffix}`;
  const pageUrl = `${cleanBase}/?code=${cleanCode}${isEn ? "&lang=en" : ""}`;
  const title = isEn ? `Impostor • Join game (${formattedCode})` : `Impostor • Dołącz do gry (${formattedCode})`;
  const description = isEn
    ? `Click to join the lobby with code ${formattedCode} and play with friends!`
    : `Kliknij, aby dołączyć do lobby z kodem ${formattedCode} i zagrać ze znajomymi!`;
  const imageAlt = isEn ? `Impostor - lobby code ${formattedCode}` : `Impostor - kod lobby ${formattedCode}`;

  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`);
  html = replaceMetaContent(html, "property", "og:title", title);
  html = replaceMetaContent(html, "property", "og:description", description);
  html = replaceMetaContent(html, "property", "og:url", pageUrl);
  html = replaceMetaContent(html, "property", "og:image", imageUrl);
  html = replaceMetaContent(html, "property", "og:image:alt", imageAlt);
  html = replaceMetaContent(html, "name", "twitter:title", title);
  html = replaceMetaContent(html, "name", "twitter:description", description);
  html = replaceMetaContent(html, "name", "twitter:image", imageUrl);
  return html;
}

module.exports = { renderIndexHtml };
