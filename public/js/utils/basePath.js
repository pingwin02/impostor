export function getBasePath() {
  const pathname = window.location.pathname || "/";
  if (pathname.endsWith("/")) {
    return pathname;
  }
  const idx = pathname.lastIndexOf("/");
  return idx >= 0 ? pathname.slice(0, idx + 1) : "/";
}

export function apiUrl(endpoint) {
  const clean = endpoint.replace(/^\/+/, "");
  return `${getBasePath()}${clean}`;
}

export function socketPath() {
  return `${getBasePath()}socket.io`;
}

export function buildInviteUrl(code, lang) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("code", code);
  if (lang === "en") {
    url.searchParams.set("lang", "en");
  }
  return url.toString();
}
