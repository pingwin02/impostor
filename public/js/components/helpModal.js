import { el, openModal, closeModal, appendInlineCode } from "../utils/dom.js";

const TABS = [
  { id: "rules", labelKey: "helpTabRules" },
  { id: "flow", labelKey: "helpTabFlow" },
  { id: "roles", labelKey: "helpTabRoles" },
  { id: "packs", labelKey: "helpTabPacks" }
];

const WORD_PACK_ITEMS = [
  { slug: "holidays", emoji: "🎄", count: 60 },
  { slug: "wildlife", emoji: "🦁", count: 50 },
  { slug: "food", emoji: "🍕", count: 60 },
  { slug: "daily", emoji: "🏠", count: 50 },
  { slug: "health", emoji: "🫀", count: 50 },
  { slug: "fashion", emoji: "👕", count: 50 },
  { slug: "sport", emoji: "⚽", count: 50 },
  { slug: "tech", emoji: "💻", count: 50 },
  { slug: "transport", emoji: "🚗", count: 50 }
];

const RULES_ITEMS = [
  { icon: "🎯", titleKey: "howToPlayGoalTitle", descKey: "howToPlayGoalDesc" },
  { icon: "🏆", titleKey: "howToPlayWinTitle", descKey: "howToPlayWinDesc" },
  { icon: "📱", titleKey: "howToPlayLocalTitle", descKey: "howToPlayLocalDesc" }
];

const FLOW_ITEMS = [
  { icon: "🔄", titleKey: "howToPlayCircleTitle", descKey: "howToPlayCircleDesc" },
  { icon: "💬", titleKey: "howToPlayDiscussionTitle", descKey: "howToPlayDiscussionDesc" },
  { icon: "🗳️", titleKey: "howToPlayVotingTitle", descKey: "howToPlayVotingDesc" },
  { icon: "⚡", titleKey: "howToPlayAbilitiesTitle", descKey: "howToPlayAbilitiesDesc" }
];

const ROLE_GROUPS = [
  {
    key: "factionCivilian",
    faction: "civilian",
    roles: ["civilian", "inquisitor", "lawyer", "inspector", "analyst"]
  },
  {
    key: "factionImpostor",
    faction: "impostor",
    roles: ["impostor", "provoker", "demagogue", "infiltrator", "spy"]
  },
  {
    key: "factionRare",
    faction: "rare",
    roles: ["paranoid", "assassin", "crownWitness", "timeMaster", "copycat", "phantom"]
  }
];

function buildInfoItems(items, t) {
  return el(
    "div",
    { className: "stack" },
    items.map((step) =>
      el("div", { className: "help-item" }, [
        el("span", { className: "help-item-icon", text: step.icon }),
        el("div", { className: "help-item-body" }, [
          el("strong", { text: t(step.titleKey) }),
          el("span", { className: "muted", text: t(step.descKey) })
        ])
      ])
    )
  );
}

function buildRolesTab(t) {
  const nodes = [
    el("div", { className: "banner banner-note muted" }, [
      el("span", { className: "banner-note-icon", text: "ℹ️" }),
      el("span", { className: "banner-note-text", text: t("rolesDisclaimerBase") })
    ])
  ];

  for (const group of ROLE_GROUPS) {
    nodes.push(el("div", { className: "role-group-title", text: t(group.key) }));
    if (group.faction === "rare") {
      nodes.push(
        el("div", { className: "banner banner-note muted" }, [
          el("span", { className: "banner-note-icon", text: "ℹ️" }),
          el("span", { className: "banner-note-text", text: t("rolesDisclaimerRare") })
        ])
      );
    }
    nodes.push(
      el(
        "div",
        { className: "stack" },
        group.roles.map((roleKey) =>
          el("div", { className: `help-role-card faction-${group.faction}` }, [
            el("div", { className: "row space-between" }, [
              el("strong", { className: "help-role-name", text: t(`roles.${roleKey}.name`) }),
              el("span", {
                className: `badge badge-${group.faction}`,
                text: t(`helpRoleMeta.${roleKey}`)
              })
            ]),
            el("span", { className: "muted help-role-desc", text: t(`helpRoles.${roleKey}`) })
          ])
        )
      )
    );
  }

  return el("div", { className: "stack" }, nodes);
}

function buildPacksTab(t) {
  const introEl = el("span", { className: "banner-note-text" });
  appendInlineCode(introEl, t("helpPacksIntro"));
  return el("div", { className: "stack" }, [
    el("div", { className: "banner banner-note muted" }, [
      el("span", { className: "banner-note-icon", text: "ℹ️" }),
      introEl
    ]),
    ...WORD_PACK_ITEMS.map((pack) =>
      el("div", { className: "help-pack-card" }, [
        el("div", { className: "row space-between" }, [
          el("strong", { className: "help-role-name", text: `${pack.emoji} ${t(`helpPacks.${pack.slug}.name`)}` }),
          el("span", { className: "badge", text: `${pack.count}` })
        ]),
        el("span", { className: "muted help-role-desc", text: t(`helpPacks.${pack.slug}.desc`) }),
        el("span", {
          className: "help-pack-examples",
          text: `${t("helpExamplesLabel")}: ${t(`helpPacks.${pack.slug}.examples`)}`
        })
      ])
    )
  ]);
}

export function openHowToPlayModal(t) {
  let activeTab = "rules";
  const tabsBar = el("div", { className: "tabs help-tabs" });
  const contentMount = el("div", { className: "help-tab-mount" });

  const renderTab = () => {
    tabsBar.replaceChildren(
      ...TABS.map((tab) =>
        el("button", {
          type: "button",
          className: `tab-btn ${activeTab === tab.id ? "active" : ""}`,
          text: t(tab.labelKey),
          onClick: () => {
            if (activeTab === tab.id) {
              return;
            }
            activeTab = tab.id;
            renderTab();
          }
        })
      )
    );

    const panel =
      activeTab === "rules"
        ? buildInfoItems(RULES_ITEMS, t)
        : activeTab === "flow"
          ? buildInfoItems(FLOW_ITEMS, t)
          : activeTab === "roles"
            ? buildRolesTab(t)
            : buildPacksTab(t);

    contentMount.replaceChildren(el("div", { className: "help-tab-content" }, [panel]));
  };

  renderTab();

  openModal(
    el("div", { className: "modal-stack" }, [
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
      tabsBar,
      contentMount,
      el("button", {
        type: "button",
        className: "btn btn-primary btn-block",
        text: t("gotIt"),
        onClick: closeModal
      })
    ])
  );
}
