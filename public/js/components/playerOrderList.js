import { el, openModal, closeModal, capitalizeFirst, formatPlayerName } from "../utils/dom.js";

function createDragHandleIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");
  for (const cx of [9, 15]) {
    for (const cy of [6, 12, 18]) {
      const circle = document.createElementNS(ns, "circle");
      circle.setAttribute("cx", String(cx));
      circle.setAttribute("cy", String(cy));
      circle.setAttribute("r", "1.6");
      svg.appendChild(circle);
    }
  }
  return svg;
}

function openEditPlayerModal({ initialName, players, currentIdx, labels, onSave }) {
  const errorEl = el("span", { className: "field-error hidden" });
  const input = el("input", {
    type: "text",
    className: "input",
    maxlength: "24",
    autocapitalize: "words",
    autocomplete: "off",
    placeholder: labels.placeholder || "",
    onInput: (e) => {
      const formatted = capitalizeFirst(e.target.value);
      if (e.target.value !== formatted) {
        e.target.value = formatted;
      }
      if (formatted.trim()) {
        input.classList.remove("input-invalid");
      }
      errorEl.classList.add("hidden");
      errorEl.textContent = "";
    }
  });
  input.value = initialName;

  const form = el(
    "form",
    {
      className: "stack",
      onSubmit: (e) => {
        e.preventDefault();
        const nextName = formatPlayerName(input.value);
        if (!nextName) {
          input.classList.add("input-invalid");
          input.focus();
          return;
        }
        const duplicate = players.some((p, i) => i !== currentIdx && p.toLowerCase() === nextName.toLowerCase());
        if (duplicate) {
          input.classList.add("input-invalid");
          if (labels.nameTaken) {
            errorEl.textContent = labels.nameTaken;
            errorEl.classList.remove("hidden");
          }
          input.focus();
          return;
        }
        closeModal();
        onSave(nextName);
      }
    },
    [
      el("h3", { className: "card-title", text: labels.editTitle || labels.editLabel }),
      input,
      errorEl,
      el("button", { type: "submit", className: "btn btn-primary btn-block", text: labels.saveLabel || "Save" }),
      el("button", {
        type: "button",
        className: "btn btn-ghost btn-block",
        text: labels.cancelLabel || "Cancel",
        onClick: closeModal
      })
    ]
  );

  openModal(form);
  requestAnimationFrame(() => {
    input.focus();
    input.select();
  });
}

export function createPlayerOrderList({
  players,
  kickLabel,
  hostLabel = "",
  editLabels = null,
  onReorder,
  onEdit = null,
  onRemove
}) {
  const container = el("div", { className: "player-order-list" });
  const rowNodes = [];
  let dragState = null;

  function findDropIndex(dragCenterY) {
    let bestIdx = dragState.fromIdx;
    let bestDist = Infinity;
    for (let i = 0; i < dragState.baseCenters.length; i += 1) {
      const dist = Math.abs(dragCenterY - dragState.baseCenters[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function updateIndexLabels(fromIdx, toIdx) {
    for (let i = 0; i < rowNodes.length; i += 1) {
      const idxEl = rowNodes[i].querySelector(".player-order-index");
      if (!idxEl) {
        continue;
      }
      if (i === fromIdx) {
        idxEl.textContent = `${toIdx + 1}.`;
      } else if (toIdx > fromIdx && i > fromIdx && i <= toIdx) {
        idxEl.textContent = `${i}.`;
      } else if (toIdx < fromIdx && i >= toIdx && i < fromIdx) {
        idxEl.textContent = `${i + 2}.`;
      } else {
        idxEl.textContent = `${i + 1}.`;
      }
    }
  }

  function applySiblingShifts(toIdx) {
    const { fromIdx, stride, placeholder, firstTop } = dragState;
    for (let i = 0; i < rowNodes.length; i += 1) {
      if (i === fromIdx) {
        continue;
      }
      if (toIdx > fromIdx && i > fromIdx && i <= toIdx) {
        rowNodes[i].style.transform = `translateY(${-stride}px)`;
      } else if (toIdx < fromIdx && i >= toIdx && i < fromIdx) {
        rowNodes[i].style.transform = `translateY(${stride}px)`;
      } else {
        rowNodes[i].style.transform = "";
      }
    }
    placeholder.style.top = `${firstTop + toIdx * stride}px`;
    updateIndexLabels(fromIdx, toIdx);
  }

  function updateDragPosition() {
    if (!dragState) {
      return;
    }
    const scrollDelta = container.scrollTop - dragState.startScrollTop;
    const rawDelta = dragState.lastClientY - dragState.startY + scrollDelta;
    const deltaY = Math.max(dragState.minDelta, Math.min(dragState.maxDelta, rawDelta));
    dragState.row.style.transform = `translateY(${deltaY}px)`;
    const dragCenterY = dragState.baseCenters[dragState.fromIdx] + deltaY;
    const nextIdx = findDropIndex(dragCenterY);
    if (nextIdx !== dragState.toIdx) {
      dragState.toIdx = nextIdx;
      applySiblingShifts(nextIdx);
    }
  }

  function stepAutoScroll() {
    if (!dragState) {
      return;
    }
    const maxScrollTop = Math.max(0, dragState.initialScrollHeight - container.clientHeight);
    if (maxScrollTop > 0) {
      const rect = container.getBoundingClientRect();
      const edge = 42;
      let speed = 0;
      if (dragState.lastClientY < rect.top + edge) {
        speed = -Math.ceil(((rect.top + edge - dragState.lastClientY) / edge) * 8);
      } else if (dragState.lastClientY > rect.bottom - edge) {
        speed = Math.ceil(((dragState.lastClientY - (rect.bottom - edge)) / edge) * 8);
      }
      if (speed !== 0) {
        const nextScroll = Math.max(0, Math.min(maxScrollTop, container.scrollTop + speed));
        if (nextScroll !== container.scrollTop) {
          container.scrollTop = nextScroll;
          updateDragPosition();
        }
      }
    }
    dragState.rafId = requestAnimationFrame(stepAutoScroll);
  }

  function onPointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) {
      return;
    }
    if (e.cancelable) {
      e.preventDefault();
    }
    dragState.lastClientY = e.clientY;
    updateDragPosition();
  }

  function finishDrag(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) {
      return;
    }
    const { row, placeholder, captureTarget, pointerId, fromIdx, toIdx, rafId } = dragState;
    if (rafId) {
      cancelAnimationFrame(rafId);
    }
    if (captureTarget && typeof captureTarget.releasePointerCapture === "function") {
      try {
        captureTarget.releasePointerCapture(pointerId);
      } catch {
        void 0;
      }
    }
    container.classList.remove("is-reordering");
    row.classList.remove("is-dragging");
    for (let i = 0; i < rowNodes.length; i += 1) {
      rowNodes[i].style.transform = "";
      const idxEl = rowNodes[i].querySelector(".player-order-index");
      if (idxEl) {
        idxEl.textContent = `${i + 1}.`;
      }
    }
    placeholder.remove();
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", finishDrag);
    window.removeEventListener("pointercancel", finishDrag);
    dragState = null;
    if (toIdx !== fromIdx) {
      onReorder(fromIdx, toIdx);
    }
  }

  function startDrag(e, row, fromIdx) {
    if (dragState || players.length < 2) {
      return;
    }
    if (e.cancelable) {
      e.preventDefault();
    }
    const captureTarget = e.currentTarget;
    if (captureTarget && typeof captureTarget.setPointerCapture === "function") {
      try {
        captureTarget.setPointerCapture(e.pointerId);
      } catch {
        void 0;
      }
    }
    const gap = parseFloat(window.getComputedStyle(container).rowGap) || 6;
    const rowHeight = row.offsetHeight;
    const stride = rowHeight + gap;
    const firstTop = rowNodes[0].offsetTop;
    const baseCenters = rowNodes.map((node) => node.offsetTop + node.offsetHeight / 2);
    const placeholder = el("div", { className: "player-drop-placeholder" });
    placeholder.style.height = `${rowHeight}px`;
    placeholder.style.top = `${firstTop + fromIdx * stride}px`;
    container.appendChild(placeholder);

    dragState = {
      pointerId: e.pointerId,
      captureTarget,
      row,
      placeholder,
      fromIdx,
      toIdx: fromIdx,
      stride,
      firstTop,
      baseCenters,
      minDelta: -fromIdx * stride,
      maxDelta: (rowNodes.length - 1 - fromIdx) * stride,
      initialScrollHeight: container.scrollHeight,
      startY: e.clientY,
      lastClientY: e.clientY,
      startScrollTop: container.scrollTop,
      rafId: null
    };
    container.classList.add("is-reordering");
    row.classList.add("is-dragging");
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    dragState.rafId = requestAnimationFrame(stepAutoScroll);
  }

  players.forEach((name, idx) => {
    const handle = el(
      "span",
      {
        className: "player-drag-handle",
        "aria-label": `Drag ${name}`
      },
      [createDragHandleIcon()]
    );
    const editBtn =
      typeof onEdit === "function" && editLabels
        ? el("button", {
            type: "button",
            className: "player-order-btn",
            title: editLabels.editLabel,
            "aria-label": `${editLabels.editLabel} ${name}`,
            text: "✎",
            onClick: () =>
              openEditPlayerModal({
                initialName: name,
                players,
                currentIdx: idx,
                labels: editLabels,
                onSave: (nextName) => onEdit(idx, nextName)
              })
          })
        : null;
    const removeBtn = el("button", {
      type: "button",
      className: "player-order-btn player-order-remove",
      "aria-label": `${kickLabel} ${name}`,
      text: "×",
      onClick: () => onRemove(idx)
    });
    const actions = el("div", { className: "player-order-actions" }, [editBtn, removeBtn]);
    const row = el("div", { className: "player-order-row" }, [
      handle,
      el("span", { className: "player-order-index", text: `${idx + 1}.` }),
      el("span", {
        className: "player-order-name",
        title: idx === 0 && hostLabel ? hostLabel : null,
        text: idx === 0 ? `👑 ${name}` : name
      }),
      actions
    ]);

    handle.addEventListener("pointerdown", (e) => startDrag(e, row, idx));
    row.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.target.closest("button") || e.target.closest(".player-drag-handle")) {
        return;
      }
      startDrag(e, row, idx);
    });

    rowNodes.push(row);
    container.appendChild(row);
  });

  return container;
}
