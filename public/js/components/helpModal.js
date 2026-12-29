import { el, openModal, closeModal } from "../utils/dom.js";

const RULE_STEPS = [
  { icon: "🎯", titleKey: "howToPlayGoalTitle", descKey: "howToPlayGoalDesc" },
  { icon: "🔄", titleKey: "howToPlayCircleTitle", descKey: "howToPlayCircleDesc" },
  { icon: "💬", titleKey: "howToPlayDiscussionTitle", descKey: "howToPlayDiscussionDesc" },
  { icon: "🗳️", titleKey: "howToPlayVotingTitle", descKey: "howToPlayVotingDesc" },
  { icon: "🏆", titleKey: "howToPlayWinTitle", descKey: "howToPlayWinDesc" },
  { icon: "🎭", titleKey: "howToPlayRolesTitle", descKey: "howToPlayRolesDesc" },
  { icon: "📱", titleKey: "howToPlayLocalTitle", descKey: "howToPlayLocalDesc" }
];

export function openHowToPlayModal(t) {
  const items = RULE_STEPS.map((step) =>
    el("div", { className: "help-item" }, [
      el("span", { className: "help-item-icon", text: step.icon }),
      el("div", { className: "help-item-body" }, [
        el("strong", { text: t(step.titleKey) }),
        el("span", { className: "muted", text: t(step.descKey) })
      ])
    ])
  );

  openModal(
    el("div", { className: "stack" }, [
      el("div", { className: "row space-between" }, [
        el("h3", { className: "card-title help-modal-title", text: t("howToPlayTitle") }),
        el("button", {
          type: "button",
          className: "btn-icon",
          "aria-label": t("close"),
          text: "×",
          onClick: closeModal
        })
      ]),
      el("div", { className: "stack" }, items),
      el("button", {
        type: "button",
        className: "btn btn-primary btn-block",
        text: t("gotIt"),
        onClick: closeModal
      })
    ])
  );
}
