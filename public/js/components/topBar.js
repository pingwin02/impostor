import { el, clear } from "../utils/dom.js";
import { createSvgIcon } from "../utils/icons.js";

export function renderTopBarView({
  container,
  theme,
  lang,
  soundEnabled,
  t,
  onGoHome,
  onToggleSound,
  onOpenHelp,
  onOpenStats,
  onToggleTheme,
  onToggleLang,
  onToggleFullscreen
}) {
  clear(container);
  const brand = el(
    "button",
    {
      type: "button",
      className: "brand-chip brand-chip-btn",
      onClick: onGoHome
    },
    [el("img", { src: "./favicon.svg", alt: "Impostor" }), el("span", { text: "Impostor" })]
  );

  const soundBtn = el(
    "button",
    {
      type: "button",
      className: "btn-icon",
      title: soundEnabled ? t("soundOn") : t("soundOff"),
      "aria-label": soundEnabled ? t("soundOn") : t("soundOff"),
      onClick: onToggleSound
    },
    [createSvgIcon(soundEnabled ? "soundOn" : "soundOff")]
  );

  const helpBtn = el(
    "button",
    {
      type: "button",
      className: "btn-icon",
      title: t("howToPlayTitle"),
      "aria-label": t("howToPlayTitle"),
      onClick: onOpenHelp
    },
    [createSvgIcon("help")]
  );

  const themeBtn = el(
    "button",
    {
      type: "button",
      className: "btn-icon",
      title: theme === "dark" ? "Light mode" : "Dark mode",
      "aria-label": theme === "dark" ? "Light mode" : "Dark mode",
      onClick: onToggleTheme
    },
    [createSvgIcon(theme === "dark" ? "sun" : "moon")]
  );

  const langBtn = el("button", {
    type: "button",
    className: "btn-icon",
    text: lang.toUpperCase(),
    onClick: onToggleLang
  });

  const statsBtn = el(
    "button",
    {
      type: "button",
      className: "btn-icon",
      title: t("statsGlobalTitle"),
      "aria-label": t("statsGlobalTitle"),
      onClick: onOpenStats
    },
    [createSvgIcon("stats")]
  );

  const fsBtn = el(
    "button",
    {
      type: "button",
      className: "btn-icon",
      title: "Fullscreen",
      "aria-label": "Fullscreen",
      onClick: onToggleFullscreen
    },
    [createSvgIcon("fullscreen")]
  );

  container.appendChild(brand);
  container.appendChild(
    el("div", { className: "top-actions" }, [helpBtn, statsBtn, soundBtn, themeBtn, langBtn, fsBtn])
  );
}
