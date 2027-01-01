import { el, openModal, closeModal, capitalizeFirst } from "../utils/dom.js";

export function normalizeNoteText(text) {
  return String(text || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

function isDuplicateNote(sharedNotes, text, ignoreNoteId = null) {
  const normalized = normalizeNoteText(text);
  if (!normalized) {
    return false;
  }
  return sharedNotes.some((entry) =>
    (entry.notes || []).some((note) => note.id !== ignoreNoteId && normalizeNoteText(note.text) === normalized)
  );
}

function openEditNoteModal({
  playerName,
  round,
  initialText,
  noteId = null,
  sharedNotes = [],
  canDelete,
  onSave,
  onDelete,
  t
}) {
  const errorEl = el("span", { className: "field-error hidden" });
  const input = el("input", {
    type: "text",
    className: "input",
    maxlength: "140",
    autocapitalize: "sentences",
    placeholder: t("noteTextPlaceholder"),
    onInput: (e) => {
      const formatted = capitalizeFirst(e.target.value);
      if (e.target.value !== formatted) {
        e.target.value = formatted;
      }
      input.classList.remove("input-invalid");
      errorEl.classList.add("hidden");
      errorEl.textContent = "";
    }
  });
  input.value = capitalizeFirst(initialText || "");

  const form = el(
    "form",
    {
      className: "stack",
      onSubmit: (e) => {
        e.preventDefault();
        const val = capitalizeFirst(input.value.trim());
        if (val && isDuplicateNote(sharedNotes, val, noteId)) {
          input.classList.add("input-invalid");
          errorEl.textContent = t("errors.duplicate_note");
          errorEl.classList.remove("hidden");
          input.focus();
          return;
        }
        closeModal();
        onSave(val);
      }
    },
    [
      el("h3", { className: "card-title", text: `${t("othersNotesTab")} — ${t("round")} ${round}` }),
      el("span", { className: "muted", text: playerName }),
      input,
      errorEl,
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

function orderPlayersForDisplay(sharedNotes, currentRound, roundStarters) {
  const starterId = roundStarters ? roundStarters[currentRound] || roundStarters[String(currentRound)] : null;
  let rotated = sharedNotes;
  if (starterId) {
    const starterIdx = sharedNotes.findIndex((entry) => entry.playerId === starterId);
    if (starterIdx >= 0) {
      rotated = [...sharedNotes.slice(starterIdx), ...sharedNotes.slice(0, starterIdx)];
    }
  }
  const alive = rotated.filter((entry) => entry.alive !== false);
  const eliminated = rotated.filter((entry) => entry.alive === false);
  return [...alive, ...eliminated];
}

function shouldShowPlayerRound(entry, round, roundNotes, activeRound) {
  if (roundNotes.length > 0) {
    return true;
  }
  const eliminatedAt = Number(entry.eliminatedAtRound);
  if (eliminatedAt > 0) {
    return round <= eliminatedAt;
  }
  if (entry.alive === false && round === activeRound) {
    return false;
  }
  return true;
}

function buildPlayerNotesList({
  sharedNotes,
  currentRound,
  roundStarters,
  myId,
  canEditOwn,
  canHostEdit,
  onSaveNote,
  onDelete,
  onPeekRole,
  t
}) {
  const list = el("div", { className: "notes-list notes-list-log" });
  const activeRound = Number(currentRound) || 1;
  const totalRounds = Math.max(
    1,
    activeRound,
    ...sharedNotes.flatMap((entry) => (entry.notes || []).map((n) => Number(n.round) || 1))
  );
  const orderedPlayers = orderPlayersForDisplay(sharedNotes, activeRound, roundStarters);

  for (const entry of orderedPlayers) {
    const isEliminated = entry.alive === false;
    const roundRows = [];

    for (let round = totalRounds; round >= 1; round -= 1) {
      const roundNotes = (entry.notes || [])
        .filter((n) => (Number(n.round) || 1) === round)
        .sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));

      if (!shouldShowPlayerRound(entry, round, roundNotes, activeRound)) {
        continue;
      }

      const isCurrentRound = round === activeRound;
      const isOwnCurrent = Boolean(canEditOwn && myId && entry.playerId === myId && isCurrentRound);
      const canEditEntry = Boolean(onSaveNote && (canHostEdit || isOwnCurrent));
      const canDeleteEntry = Boolean(onDelete && (canHostEdit || isOwnCurrent));

      if (roundNotes.length === 0) {
        const addMissingBtn = canEditEntry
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
                  noteId: null,
                  sharedNotes,
                  canDelete: false,
                  onSave: (text) => {
                    if (text) {
                      onSaveNote(entry.playerId, round, null, text);
                    }
                  },
                  onDelete: () => {},
                  t
                })
            })
          : null;

        roundRows.push(
          el("div", { className: "note-round-row" }, [
            el("span", { className: "note-item-body" }, [
              el("span", { className: "note-round-label", text: `${t("round")} ${round}: ` }),
              el("em", { className: "note-missing", text: t("missingNoteLabel") })
            ]),
            addMissingBtn
          ])
        );
        continue;
      }

      for (const note of roundNotes) {
        const actions =
          canEditEntry || canDeleteEntry
            ? el("div", { className: "note-item-actions" }, [
                canEditEntry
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
                          noteId: note.id,
                          sharedNotes,
                          canDelete: canDeleteEntry,
                          onSave: (text) => onSaveNote(entry.playerId, round, note.id, text),
                          onDelete: () => onSaveNote(entry.playerId, round, note.id, ""),
                          t
                        })
                    })
                  : null,
                canDeleteEntry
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

        roundRows.push(
          el("div", { className: "note-round-row" }, [
            el("span", { className: "note-item-body" }, [
              el("span", { className: "note-round-label", text: `${t("round")} ${round}: ` }),
              el("span", { text: note.text })
            ]),
            actions
          ])
        );
      }
    }

    if (roundRows.length === 0 && !onPeekRole) {
      continue;
    }

    const peekBtn =
      typeof onPeekRole === "function"
        ? el("button", {
            type: "button",
            className: "player-order-btn",
            title: t("peekRoleBtn"),
            "aria-label": `${t("peekRoleBtn")} ${entry.playerName}`,
            text: "👁",
            onClick: () => onPeekRole(entry.playerId)
          })
        : null;

    list.appendChild(
      el("div", { className: `note-player-group ${isEliminated ? "is-eliminated" : ""}` }, [
        el("div", { className: "note-player-header" }, [
          el("div", { className: "row" }, [
            el("strong", { text: entry.playerName }),
            isEliminated ? el("span", { className: "badge", text: `💀 ${t("eliminatedBadge")}` }) : null
          ]),
          peekBtn
        ]),
        roundRows.length > 0 ? el("div", { className: "note-player-rounds" }, roundRows) : null
      ])
    );
  }

  return list;
}

export function createNotesPanel({
  myId = "",
  sharedNotes,
  currentRound = 1,
  roundStarters = null,
  canEditOwn = false,
  canHostEdit = false,
  onDelete,
  onSaveNote = null,
  onPeekRole = null,
  t
}) {
  const saveHandler = typeof onSaveNote === "function" ? onSaveNote : null;
  return el("section", { className: "card stack" }, [
    el("h3", { className: "card-title", text: `📝 ${t("othersNotesTab")}` }),
    buildPlayerNotesList({
      sharedNotes: Array.isArray(sharedNotes) ? sharedNotes : [],
      currentRound,
      roundStarters,
      myId,
      canEditOwn: Boolean(canEditOwn && saveHandler),
      canHostEdit: Boolean(canHostEdit && saveHandler),
      onSaveNote: saveHandler,
      onDelete,
      onPeekRole,
      t
    })
  ]);
}
