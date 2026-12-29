import { el } from "../utils/dom.js";

function buildIntelNode(card, lang, t) {
  const data = card.roleData || {};
  if (card.role === "inspector") {
    const label = data.cleanPlayer ? `${t("cleanPlayerHint")}: ${data.cleanPlayer.name}` : t("noCleanPlayer");
    return el("div", { className: "secret-intel", text: `🛡️ ${label}` });
  }
  if (card.role === "analyst" && data.factionCounts) {
    const c = data.factionCounts;
    return el("div", {
      className: "secret-intel",
      text: `📊 ${t("factionBreakdown")}: 🟢 ${c.civilian} | 🔴 ${c.impostor} | 🟣 ${c.rare}`
    });
  }
  if (card.role === "infiltrator" && data.category) {
    const catName = lang === "en" ? data.category.nameEn : data.category.namePl;
    return el("div", { className: "secret-intel", text: `🗂️ ${t("categoryHint")}: ${catName}` });
  }
  if (card.role === "spy") {
    const label = data.specialCivilian
      ? `${t("specialCivilianHint")}: ${data.specialCivilian.name}`
      : t("noSpecialCivilian");
    return el("div", { className: "secret-intel", text: `🕵️ ${label}` });
  }
  if (card.role === "assassin" && data.target) {
    return el("div", { className: "secret-intel", text: `🎯 ${t("assassinTargetHint")}: ${data.target.name}` });
  }
  if (card.role === "crownWitness" && Array.isArray(data.impostors)) {
    const names = data.impostors.map((i) => i.name).join(", ");
    return el("div", { className: "secret-intel", text: `👁️ ${t("impostorsListHint")}: ${names}` });
  }
  if (card.role === "timeMaster" && data.targetRound) {
    return el("div", { className: "secret-intel", text: `⏳ ${t("timeMasterHint")} ${data.targetRound}` });
  }
  if (card.role === "copycat" && data.idol) {
    return el("div", { className: "secret-intel", text: `🎭 ${t("copycatIdolHint")}: ${data.idol.name}` });
  }
  if (card.role === "phantom") {
    const label = card.immunityUsed ? t("phantomImmunityUsed") : t("phantomImmunityActive");
    return el("div", { className: "secret-intel", text: `👻 ${label}` });
  }
  return null;
}

export function createSwipeCard({
  card,
  lang,
  t,
  onRevealed,
  mode = "click",
  actionNode = null,
  initiallyRevealed = false,
  onRevealChange = null
}) {
  const roleName = t(`roles.${card.role}.name`);
  const roleDesc = t(`roles.${card.role}.desc`);
  const badgeCls =
    card.faction === "impostor"
      ? "badge badge-impostor"
      : card.faction === "rare"
        ? "badge badge-rare"
        : "badge badge-civilian";

  const secretContent = [
    el("span", { className: `${badgeCls} secret-role-badge`, text: roleName }),
    el("div", { className: "muted", text: roleDesc }),
    card.word
      ? el("div", { className: "stack secret-word-block" }, [
          el("span", { className: "secret-word-label", text: t("secretWordLabel") }),
          el("div", { className: "secret-word", text: card.word })
        ])
      : el("div", { className: "secret-word", text: t("noWordLabel") }),
    buildIntelNode(card, lang, t),
    actionNode
  ];

  let revealedNotified = false;
  const notifyRevealed = () => {
    if (!revealedNotified) {
      revealedNotified = true;
      if (typeof onRevealed === "function") {
        onRevealed();
      }
    }
  };

  if (mode === "swipe") {
    const secretLayer = el("div", { className: `swipe-secret swipe-secret-under faction-${card.faction}` }, [
      ...secretContent
    ]);
    secretLayer.style.visibility = "hidden";

    const coverLayer = el("div", { className: "swipe-cover swipe-cover-draggable" }, [
      el("div", { className: "swipe-handle" }),
      el("span", { className: "swipe-chevron", text: "▲" }),
      el("strong", { text: t("dragToReveal") }),
      el("span", { className: "muted", text: t("dragReleaseToHide") })
    ]);

    let dragging = false;
    let startY = 0;

    const resetCover = () => {
      if (!dragging) {
        return;
      }
      dragging = false;
      coverLayer.style.transition = "transform 0.2s ease";
      coverLayer.style.transform = "translateY(0px)";
      secretLayer.style.visibility = "hidden";
    };

    coverLayer.addEventListener("pointerdown", (e) => {
      dragging = true;
      startY = e.clientY;
      coverLayer.style.transition = "none";
      if (typeof coverLayer.setPointerCapture === "function") {
        coverLayer.setPointerCapture(e.pointerId);
      }
    });

    coverLayer.addEventListener("pointermove", (e) => {
      if (!dragging) {
        return;
      }
      const maxLift = Math.max(220, coverLayer.offsetHeight);
      const dy = Math.max(-maxLift, Math.min(0, e.clientY - startY));
      secretLayer.style.visibility = dy < -2 ? "visible" : "hidden";
      coverLayer.style.transform = `translateY(${dy}px)`;
      if (Math.abs(dy) >= 60) {
        notifyRevealed();
      }
    });

    coverLayer.addEventListener("pointerup", resetCover);
    coverLayer.addEventListener("pointercancel", resetCover);
    coverLayer.addEventListener("lostpointercapture", resetCover);

    return el("div", { className: "swipe-card-wrap swipe-card-draggable" }, [secretLayer, coverLayer]);
  }

  const secretLayer = el("div", { className: `swipe-secret faction-${card.faction} hidden` }, secretContent);
  const coverLayer = el("button", { type: "button", className: "swipe-cover" }, [
    el("span", { className: "reveal-eye", text: "👁️" }),
    el("strong", { text: t("swipeToReveal") }),
    el("span", { className: "btn btn-primary btn-sm", text: t("revealBtn") })
  ]);

  const hideBtn = el("button", {
    type: "button",
    className: "btn btn-secondary btn-block hidden",
    text: t("hideBtn")
  });

  const setRevealed = (show) => {
    coverLayer.classList.toggle("hidden", show);
    secretLayer.classList.toggle("hidden", !show);
    hideBtn.classList.toggle("hidden", !show);
    if (show) {
      notifyRevealed();
    }
  };

  coverLayer.addEventListener("click", () => {
    setRevealed(true);
    if (onRevealChange) {
      onRevealChange(true);
    }
  });
  hideBtn.addEventListener("click", () => {
    setRevealed(false);
    if (onRevealChange) {
      onRevealChange(false);
    }
  });
  if (initiallyRevealed) {
    setRevealed(true);
  }

  const wrap = el("div", { className: "swipe-card-wrap" }, [secretLayer, coverLayer]);
  return el("div", { className: "stack" }, [wrap, hideBtn]);
}
