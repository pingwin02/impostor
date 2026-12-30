import { el, openModal, closeModal } from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";
import { fixOrphans } from "../i18n.js";

const REPO_URL = "https://github.com/pingwin02/impostor";

const LABELS = {
  pl: {
    title: "Lista zmian",
    loading: "Ładowanie listy zmian...",
    error: "Nie udało się pobrać pliku CHANGELOG.pl.md.",
    source: "Kod źródłowy na GitHubie"
  },
  en: {
    title: "Changelog",
    loading: "Loading changelog...",
    error: "Failed to load CHANGELOG.md.",
    source: "Source code on GitHub"
  }
};

function getSectionIcon(title) {
  const lower = title.toLowerCase();
  if (lower.includes("rol")) {
    return "🎭";
  }
  if (lower.includes("poprawk") || lower.includes("fix")) {
    return "🐛";
  }
  if (lower.includes("zmian") || lower.includes("chang") || lower.includes("feat") || lower.includes("added")) {
    return "✨";
  }
  return "📌";
}

function getFactionClass(groupLabel) {
  const lower = groupLabel.toLowerCase();
  if (lower.includes("cywil") || lower.includes("civilian")) {
    return "civilian";
  }
  if (lower.includes("impostor")) {
    return "impostor";
  }
  if (lower.includes("unikat") || lower.includes("rare") || lower.includes("unique")) {
    return "rare";
  }
  return null;
}

function appendFormattedText(target, rawText, lang) {
  const parts = fixOrphans(rawText, lang).split(/(`[^`]+`)/g);
  for (const part of parts) {
    if (!part) {
      continue;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      target.appendChild(el("code", { className: "changelog-code", text: part.slice(1, -1) }));
    } else {
      target.appendChild(document.createTextNode(part));
    }
  }
}

function parseChangelogMarkdown(markdown) {
  const releases = [];
  let currentRelease = null;
  let currentSection = null;

  for (const rawLine of String(markdown || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("# ")) {
      continue;
    }
    const releaseMatch = line.match(/^##\s+\[?([^\]\s]+)\]?(?:\s*[-–—]\s*(.+))?$/);
    if (releaseMatch) {
      currentRelease = {
        version: releaseMatch[1],
        date: (releaseMatch[2] || "").trim(),
        sections: []
      };
      releases.push(currentRelease);
      currentSection = null;
      continue;
    }
    if (line.startsWith("### ") && currentRelease) {
      currentSection = {
        title: line.slice(4).trim(),
        items: []
      };
      currentRelease.sections.push(currentSection);
      continue;
    }
    if ((line.startsWith("- ") || line.startsWith("* ")) && currentSection) {
      currentSection.items.push(line.slice(2).trim());
    }
  }

  return releases;
}

function buildSectionTile(section, lang) {
  const isRolesSection = section.title.toLowerCase().includes("rol");
  const icon = getSectionIcon(section.title);

  if (isRolesSection) {
    const chips = [];
    const fallbackItems = [];
    for (const item of section.items) {
      const groupMatch = item.match(/^\*\*([^*]+):\*\*\s*(.+)$/);
      if (groupMatch) {
        const faction = getFactionClass(groupMatch[1]);
        const badgeCls = faction ? `badge badge-${faction}` : "badge";
        for (const name of groupMatch[2].split(",")) {
          const clean = name.trim();
          if (clean) {
            chips.push(el("span", { className: badgeCls, text: clean }));
          }
        }
      } else {
        fallbackItems.push(item);
      }
    }
    return el("div", { className: "changelog-section" }, [
      el("div", { className: "changelog-section-title", text: `${icon} ${section.title}` }),
      chips.length > 0 ? el("div", { className: "changelog-role-chips" }, chips) : null,
      fallbackItems.length > 0
        ? el(
            "ul",
            { className: "changelog-list" },
            fallbackItems.map((item) => {
              const li = el("li");
              appendFormattedText(li, item, lang);
              return li;
            })
          )
        : null
    ]);
  }

  return el("div", { className: "changelog-section" }, [
    el("div", { className: "changelog-section-title", text: `${icon} ${section.title}` }),
    el(
      "ul",
      { className: "changelog-list" },
      section.items.map((item) => {
        const li = el("li");
        appendFormattedText(li, item, lang);
        return li;
      })
    )
  ]);
}

function buildReleaseCard(release, lang) {
  return el("div", { className: "changelog-release-card stack" }, [
    el("div", { className: "changelog-header" }, [
      el("span", { className: "badge slider-badge-primary changelog-version-badge", text: release.version }),
      release.date ? el("span", { className: "muted changelog-date", text: release.date }) : null
    ]),
    ...release.sections.map((section) => buildSectionTile(section, lang))
  ]);
}

export function openChangelogModal(t, lang = "pl") {
  const safeLang = lang === "en" ? "en" : "pl";
  const labels = LABELS[safeLang];
  const contentBox = el("div", { className: "help-tab-content stack" }, [
    el("div", { className: "muted", text: labels.loading })
  ]);

  openModal(
    el("div", { className: "modal-stack" }, [
      el("div", { className: "row space-between" }, [
        el("h3", { className: "card-title help-modal-title", text: `📋 ${labels.title}` }),
        el("button", {
          type: "button",
          className: "btn-icon",
          "aria-label": t("close"),
          text: "×",
          onClick: closeModal
        })
      ]),
      contentBox,
      el("a", {
        className: "changelog-repo-link",
        href: REPO_URL,
        target: "_blank",
        rel: "noopener noreferrer",
        text: `${labels.source} ↗`
      }),
      el("button", {
        type: "button",
        className: "btn btn-primary btn-block",
        text: t("close"),
        onClick: closeModal
      })
    ])
  );

  fetch(apiUrl(`api/changelog?lang=${safeLang}`))
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
    .then((data) => {
      const releases = parseChangelogMarkdown(data.markdown);
      if (releases.length === 0) {
        contentBox.replaceChildren(el("div", { className: "muted", text: labels.error }));
        return;
      }
      const nodes = [];
      releases.forEach((release, idx) => {
        if (idx > 0) {
          nodes.push(el("div", { className: "divider" }));
        }
        nodes.push(buildReleaseCard(release, safeLang));
      });
      contentBox.replaceChildren(...nodes);
    })
    .catch(() => {
      contentBox.replaceChildren(el("div", { className: "banner banner-alert", text: labels.error }));
    });
}
