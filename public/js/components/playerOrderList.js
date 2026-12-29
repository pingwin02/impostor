import { el } from "../utils/dom.js";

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

export function createPlayerOrderList({ players, kickLabel, onReorder, onRemove }) {
  const container = el("div", { className: "player-order-list" });
  const rowNodes = [];
  let dragState = null;

  function clearDropIndicators() {
    for (const node of rowNodes) {
      node.classList.remove("drop-before", "drop-after");
    }
  }

  function findDropIndex(clientY) {
    let targetIdx = dragState.fromIdx;
    for (let i = 0; i < rowNodes.length; i += 1) {
      const rect = rowNodes[i].getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (i < dragState.fromIdx && clientY < midY) {
        return i;
      }
      if (i > dragState.fromIdx && clientY > midY) {
        targetIdx = i;
      }
    }
    return targetIdx;
  }

  function onPointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) {
      return;
    }
    const deltaY = e.clientY - dragState.startY;
    dragState.row.style.transform = `translateY(${deltaY}px)`;
    const nextIdx = findDropIndex(e.clientY);
    dragState.toIdx = nextIdx;
    clearDropIndicators();
    if (nextIdx < dragState.fromIdx) {
      rowNodes[nextIdx].classList.add("drop-before");
    } else if (nextIdx > dragState.fromIdx) {
      rowNodes[nextIdx].classList.add("drop-after");
    }
  }

  function finishDrag(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) {
      return;
    }
    const { row, fromIdx, toIdx } = dragState;
    row.classList.remove("is-dragging");
    row.style.transform = "";
    clearDropIndicators();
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
    e.preventDefault();
    dragState = {
      pointerId: e.pointerId,
      row,
      fromIdx,
      toIdx: fromIdx,
      startY: e.clientY
    };
    row.classList.add("is-dragging");
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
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
    const removeBtn = el("button", {
      type: "button",
      className: "player-order-btn player-order-remove",
      "aria-label": `${kickLabel} ${name}`,
      text: "×",
      onClick: () => onRemove(idx)
    });
    const row = el("div", { className: "player-order-row" }, [
      handle,
      el("span", { className: "player-order-index", text: `${idx + 1}.` }),
      el("span", { className: "player-order-name", text: name }),
      removeBtn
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
