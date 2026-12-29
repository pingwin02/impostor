import { el } from "../utils/dom.js";

export function createNotesPanel({ myName, myNotes, sharedNotes, canEdit, onAdd, onDelete, t }) {
  const readOnlyAll = Array.isArray(sharedNotes) && !canEdit;
  const children = [
    el("h3", { className: "card-title", text: `📝 ${readOnlyAll ? t("othersNotesTab") : t("notesTitle")}` })
  ];

  if (readOnlyAll) {
    const list = el("div", { className: "notes-list" });
    const timeline = [];
    for (const entry of sharedNotes) {
      for (const note of entry.notes || []) {
        timeline.push({ playerName: entry.playerName, text: note.text, createdAt: Number(note.createdAt) || 0 });
      }
    }
    timeline.sort((a, b) => a.createdAt - b.createdAt);
    if (timeline.length === 0) {
      list.appendChild(el("div", { className: "muted", text: t("noNotesYet") }));
    } else {
      for (const item of timeline) {
        list.appendChild(el("div", { className: "note-item", text: `[${item.playerName}] ${item.text}` }));
      }
    }
    children.push(list);
    return el("section", { className: "card stack" }, children);
  }

  children.push(el("p", { className: "muted", text: t("notesSharedHint") }));

  if (canEdit) {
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
    children.push(form);
  }

  const list = el("div", { className: "notes-list" });
  if (!myNotes || myNotes.length === 0) {
    list.appendChild(el("div", { className: "muted", text: t("noNotesYet") }));
  } else {
    const ownerPrefix = myName ? `[${myName}] ` : "";
    for (const note of [...myNotes].reverse()) {
      list.appendChild(
        el("div", { className: "note-item" }, [
          el("span", { text: `${ownerPrefix}${note.text}` }),
          canEdit
            ? el("button", {
                type: "button",
                className: "player-order-btn player-order-remove",
                "aria-label": "Delete",
                text: "×",
                onClick: () => onDelete(note.id)
              })
            : null
        ])
      );
    }
  }
  children.push(list);

  return el("section", { className: "card stack" }, children);
}
