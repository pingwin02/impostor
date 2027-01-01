import { el, openModal, closeModal, appendInlineCode } from "../utils/dom.js";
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
  const fixed = fixOrphans(rawText, lang);
  const parts = String(fixed).split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) {
      continue;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const strong = el("strong");
      appendInlineCode(strong, part.slice(2, -2));
      target.appendChild(strong);
    } else {
      appendInlineCode(target, part);
    }
  }
}

function parseChangelogMarkdown(markdown) {
  const releases = [];
  let currentRelease = null;
  let currentSection = null;
  let lastItem = null;

  for (const rawLine of String(markdown || "").split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("# ")) {
      continue;
    }
    const releaseMatch = trimmed.match(/^##\s+\[?([^\]\s]+)\]?(?:\s*[-–—]\s*(.+))?$/);
    if (releaseMatch) {
      currentRelease = {
        version: releaseMatch[1],
        date: (releaseMatch[2] || "").trim(),
        sections: []
      };
      releases.push(currentRelease);
      currentSection = null;
      lastItem = null;
      continue;
    }
    if (trimmed.startsWith("### ") && currentRelease) {
      currentSection = {
        title: trimmed.slice(4).trim(),
        items: []
      };
      currentRelease.sections.push(currentSection);
      lastItem = null;
      continue;
    }
    if ((rawLine.startsWith("  - ") || rawLine.startsWith("  * ") || rawLine.startsWith("\t- ")) && lastItem) {
      lastItem.children.push(trimmed.slice(2).trim());
      continue;
    }
    if ((trimmed.startsWith("- ") || trimmed.startsWith("* ")) && currentSection) {
      lastItem = { text: trimmed.slice(2).trim(), children: [] };
      currentSection.items.push(lastItem);
    }
  }

  return releases;
}

function buildChangelogList(items, lang) {
  return el(
    "ul",
    { className: "changelog-list" },
    items.map((item) => {
      const li = el("li");
      appendFormattedText(li, typeof item === "string" ? item : item.text, lang);
      if (item && Array.isArray(item.children) && item.children.length > 0) {
        li.appendChild(
          el(
            "ul",
            { className: "changelog-sublist" },
            item.children.map((childText) => {
              const subLi = el("li");
              appendFormattedText(subLi, childText, lang);
              return subLi;
            })
          )
        );
      }
      return li;
    })
  );
}

function buildSectionTile(section, lang) {
  const isRolesSection = section.title.toLowerCase().includes("rol");
  const icon = getSectionIcon(section.title);

  if (isRolesSection) {
    const chips = [];
    const fallbackItems = [];
    for (const item of section.items) {
      const text = typeof item === "string" ? item : item.text;
      const groupMatch = text.match(/^\*\*([^*]+):\*\*\s*(.+)$/);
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
      fallbackItems.length > 0 ? buildChangelogList(fallbackItems, lang) : null
    ]);
  }

  return el("div", { className: "changelog-section" }, [
    el("div", { className: "changelog-section-title", text: `${icon} ${section.title}` }),
    buildChangelogList(section.items, lang)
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
  const tocBar = el("div", { className: "changelog-toc hidden" });
  const bubble = el("div", { className: "changelog-scroll-bubble", "aria-hidden": "true" });
  const contentBox = el("div", { className: "help-tab-content stack" }, [
    el("div", { className: "muted", text: labels.loading })
  ]);
  const contentMount = el("div", { className: "help-tab-mount" }, [contentBox, bubble]);
  let hideTimer = null;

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
      tocBar,
      contentMount,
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
      const cardEls = [];
      const tocBtns = [];
      let activeIdx = 0;
      let programmaticTargetTop = null;
      let settleTimer = null;

      const updateTocFades = () => {
        if (!tocBar.isConnected) {
          return;
        }
        const maxLeft = tocBar.scrollWidth - tocBar.clientWidth;
        tocBar.classList.toggle("fade-left", tocBar.scrollLeft > 4);
        tocBar.classList.toggle("fade-right", maxLeft > 4 && tocBar.scrollLeft < maxLeft - 4);
      };

      const setActive = (idx) => {
        if (idx === activeIdx && bubble.textContent === releases[idx].version) {
          return;
        }
        activeIdx = idx;
        tocBtns.forEach((btn, i) => btn.classList.toggle("active", i === idx));
        bubble.textContent = releases[idx].version;
        if (tocBtns[idx]) {
          tocBtns[idx].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }
      };

      const cancelManualScroll = () => {
        programmaticTargetTop = null;
        if (settleTimer) {
          clearTimeout(settleTimer);
          settleTimer = null;
        }
      };

      const updateScrollIndicator = () => {
        const scrollTop = contentBox.scrollTop;
        const maxScroll = Math.max(0, contentBox.scrollHeight - contentBox.clientHeight);
        if (programmaticTargetTop !== null) {
          if (Math.abs(scrollTop - programmaticTargetTop) <= 4) {
            cancelManualScroll();
          } else {
            if (settleTimer) {
              clearTimeout(settleTimer);
            }
            settleTimer = setTimeout(cancelManualScroll, 180);
          }
        } else {
          let currentIdx = 0;
          if (maxScroll > 0 && scrollTop >= maxScroll - 8) {
            currentIdx = cardEls.length - 1;
          } else if (scrollTop > 8) {
            const anchorY = scrollTop + 48;
            for (let i = 0; i < cardEls.length; i += 1) {
              if (cardEls[i].offsetTop <= anchorY) {
                currentIdx = i;
              }
            }
          }
          setActive(currentIdx);
        }
        if (maxScroll > 0) {
          const pad = 8;
          const travel = Math.max(0, contentMount.clientHeight - bubble.offsetHeight - pad * 2);
          const ratio = Math.max(0, Math.min(1, scrollTop / maxScroll));
          bubble.style.top = `${pad + ratio * travel}px`;
          bubble.classList.add("visible");
          if (hideTimer) {
            clearTimeout(hideTimer);
          }
          hideTimer = setTimeout(() => bubble.classList.remove("visible"), 1000);
        }
      };

      releases.forEach((release, idx) => {
        if (idx > 0) {
          nodes.push(el("div", { className: "divider" }));
        }
        const card = buildReleaseCard(release, safeLang);
        cardEls.push(card);
        nodes.push(card);

        const chip = el("button", {
          type: "button",
          className: `changelog-toc-btn ${idx === 0 ? "active" : ""}`,
          text: release.version,
          onClick: () => {
            const maxScroll = Math.max(0, contentBox.scrollHeight - contentBox.clientHeight);
            const targetTop = Math.min(maxScroll, Math.max(0, card.offsetTop - 4));
            programmaticTargetTop = targetTop;
            setActive(idx);
            if (settleTimer) {
              clearTimeout(settleTimer);
            }
            settleTimer = setTimeout(cancelManualScroll, 180);
            contentBox.scrollTo({ top: targetTop, behavior: "smooth" });
          }
        });
        tocBtns.push(chip);
      });

      tocBar.replaceChildren(...tocBtns);
      tocBar.classList.remove("hidden");
      tocBar.addEventListener("scroll", updateTocFades, { passive: true });
      tocBar.addEventListener(
        "wheel",
        (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && tocBar.scrollWidth > tocBar.clientWidth) {
            e.preventDefault();
            tocBar.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );
      requestAnimationFrame(updateTocFades);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(updateTocFades);
      }
      if (typeof ResizeObserver === "function") {
        const tocObserver = new ResizeObserver(() => {
          if (!tocBar.isConnected) {
            tocObserver.disconnect();
            return;
          }
          updateTocFades();
        });
        tocObserver.observe(tocBar);
        tocBtns.forEach((btn) => tocObserver.observe(btn));
      }
      bubble.textContent = releases[0].version;
      contentBox.replaceChildren(...nodes);
      contentBox.addEventListener("pointerdown", cancelManualScroll, { passive: true });
      contentBox.addEventListener("wheel", cancelManualScroll, { passive: true });
      contentBox.addEventListener("touchstart", cancelManualScroll, { passive: true });
      contentBox.addEventListener("scroll", updateScrollIndicator, { passive: true });
    })
    .catch(() => {
      contentBox.replaceChildren(el("div", { className: "banner banner-alert", text: labels.error }));
    });
}
