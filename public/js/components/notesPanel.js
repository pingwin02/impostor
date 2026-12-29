import { el, openModal, closeModal } from "../utils/dom.js";

function openEditNoteModal({ playerName, round, initialText, canDelete, onSave, onDelete, t }) {
  const input = el("input", {
    type: "text",
    className: "input",
    maxlength: "140",
    placeholder: t("noteTextPlaceholder")
  });
  input.value = initialText || "";

  const form = el(
    "form",
    {
      className: "stack",
      onSubmit: (e) => {
        e.preventDefault();
        const val = input.value.trim();
        closeModal();
        onSave(val);
      }
    },
    [
      el("h3", { className: "card-title", text: `${t("othersNotesTab")} — ${t("round")} ${round}` }),
      el("span", { className: "muted", text: playerName }),
      input,
      el("div", { className: canDelete ? "grid-2" : "stack" }, [
        el("button", { type: "submit", className: "btn btn-primary btn-block", text: t("saveNoteLabel") }),
        canDelete
          ? el("button", {
              type: "button",
              className: "btn btn-danger btn-block",
              text: t("deleteNoteLabel"),
              onClick: () => {
                closeModal();
                onDelete();
              }
            })
          : null
      ]),
      el("button", { type: "button", className: "btn btn-ghost btn-block", text: t("cancel"), onClick: closeModal })
    ]
  );

  openModal(form);
  requestAnimationFrame(() => input.focus());
}

function getOrderedRoundPlayers(sharedNotes, round, roundStarters) {
  const starterId = roundStarters ? roundStarters[round] || roundStarters[String(round)] : null;
  if (!starterId) {
    return sharedNotes;
  }
  const starterIdx = sharedNotes.findIndex((entry) => entry.playerId === starterId);
  return starterIdx >= 0 ? [...sharedNotes.slice(starterIdx), ...sharedNotes.slice(0, starterIdx)] : sharedNotes;
}

function buildRoundLogList({
  sharedNotes,
  currentRound,
  roundStarters,
  myId,
  canHostEdit,
  onHostEditNote,
  onDelete,
  t
}) {
  const list = el("div", { className: "notes-list notes-list-log" });
  const totalRounds = Math.max(
    1,
    Number(currentRound) || 1,
    ...sharedNotes.flatMap((entry) => (entry.notes || []).map((n) => Number(n.round) || 1))
  );

  for (let round = 1; round <= totalRounds; round += 1) {
    if (round > 1) {
      list.appendChild(el("div", { className: "divider note-round-divider" }));
    }
    list.appendChild(el("div", { className: "note-round-header", text: `${t("round")} ${round}` }));

    const orderedPlayers = getOrderedRoundPlayers(sharedNotes, round, roundStarters);
    for (const entry of orderedPlayers) {
      const roundNotes = (entry.notes || [])
        .filter((n) => (Number(n.round) || 1) === round)
        .sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));

      if (roundNotes.length === 0) {
        const addMissingBtn = canHostEdit
          ? el("button", {
              type: "button",
              className: "player-order-btn",
              title: t("addNote"),
              "aria-label": `${t("addNote")} ${entry.playerName}`,
              text: "+",
              onClick: () =>
                openEditNoteModal({
                  playerName: entry.playerName,
                  round,
                  initialText: "",
                  canDelete: false,
                  onSave: (text) => {
                    if (text) {
                      onHostEditNote(entry.playerId, round, null, text);
                    }
                  },
                  onDelete: () => {},
                  t
                })
            })
          : null;

        list.appendChild(
          el("div", { className: "note-item" }, [
            el("span", { className: "note-item-body" }, [
              el("strong", { text: `[${entry.playerName}] ` }),
              el("em", { className: "note-missing", text: t("missingNoteLabel") })
            ]),
            addMissingBtn
          ])
        );
        continue;
      }

      for (const note of roundNotes) {
        const isCurrentRound = round === (Number(currentRound) || 1);
        const canDelete = Boolean(onDelete && (canHostEdit || (myId && entry.playerId === myId && isCurrentRound)));
        const actions =
          canHostEdit || canDelete
            ? el("div", { className: "note-item-actions" }, [
                canHostEdit
                  ? el("button", {
                      type: "button",
                      className: "player-order-btn",
                      title: t("editNoteLabel"),
                      "aria-label": `${t("editNoteLabel")} ${entry.playerName}`,
                      text: "✎",
                      onClick: () =>
                        openEditNoteModal({
                          playerName: entry.playerName,
                          round,
                          initialText: note.text,
                          canDelete: true,
                          onSave: (text) => onHostEditNote(entry.playerId, round, note.id, text),
                          onDelete: () => onHostEditNote(entry.playerId, round, note.id, ""),
                          t
                        })
                    })
                  : null,
                canDelete
                  ? el("button", {
                      type: "button",
                      className: "player-order-btn player-order-remove",
                      title: t("deleteNoteLabel"),
                      "aria-label": `${t("deleteNoteLabel")} ${entry.playerName}`,
                      text: "×",
                      onClick: () => onDelete(note.id, entry.playerId)
                    })
                  : null
              ])
            : null;

        list.appendChild(
          el("div", { className: "note-item" }, [
            el("span", { className: "note-item-body" }, [
              el("strong", { text: `[${entry.playerName}] ` }),
              el("span", { text: note.text })
            ]),
            actions
          ])
        );
      }
    }
  }

  return list;
}

export function createNotesPanel({
  myId = "",
  sharedNotes,
  currentRound = 1,
  roundStarters = null,
  canEdit,
  canHostEdit = false,
  onAdd,
  onDelete,
  onHostEditNote = null,
  t
}) {
  const hostEditable = Boolean(canHostEdit && typeof onHostEditNote === "function");
  const logCard = el("section", { className: "card stack" }, [
    el("h3", { className: "card-title", text: `📝 ${t("othersNotesTab")}` }),
    buildRoundLogList({
      sharedNotes: Array.isArray(sharedNotes) ? sharedNotes : [],
      currentRound,
      roundStarters,
      myId,
      canHostEdit: hostEditable,
      onHostEditNote,
      onDelete,
      t
    })
  ]);

  if (!canEdit) {
    return logCard;
  }

  const textInput = el("input", {
    type: "text",
    className: "input",
    maxlength: "140",
    placeholder: t("noteTextPlaceholder")
  });
  const form = el(
    "form",
    {
      className: "row",
      onSubmit: (e) => {
        e.preventDefault();
        const val = textInput.value.trim();
        if (!val) {
          return;
        }
        onAdd("", val);
        textInput.value = "";
        textInput.focus({ preventScroll: true });
      }
    },
    [textInput, el("button", { type: "submit", className: "btn btn-secondary btn-sm", text: `+ ${t("addNote")}` })]
  );

  const inputCard = el("section", { className: "card stack" }, [
    el("h3", { className: "card-title", text: `📝 ${t("notesTitle")}` }),
    form
  ]);

  return el("div", { className: "stack" }, [inputCard, logCard]);
}
