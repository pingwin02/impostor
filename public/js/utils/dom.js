export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) {
      continue;
    }
    if (key === "className") {
      node.className = value;
    } else if (key === "text") {
      node.textContent = String(value);
    } else if (key === "dataset") {
      for (const [dKey, dVal] of Object.entries(value)) {
        node.dataset[dKey] = String(dVal);
      }
    } else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "disabled" || key === "checked" || key === "selected") {
      node[key] = Boolean(value);
    } else {
      node.setAttribute(key, String(value));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function showToast(message, variant = "info", durationMs = 3000) {
  const container = document.getElementById("toast-container");
  if (!container) {
    return;
  }
  const cls = variant === "error" ? "toast toast-error" : variant === "success" ? "toast toast-success" : "toast";
  let dismissed = false;
  let timerId = null;

  const removeToast = () => {
    if (dismissed) {
      return;
    }
    dismissed = true;
    if (timerId) {
      clearTimeout(timerId);
    }
    toast.remove();
  };

  const closeBtn = el("button", {
    type: "button",
    className: "toast-close",
    "aria-label": "Close",
    text: "×",
    onClick: (e) => {
      e.stopPropagation();
      removeToast();
    }
  });

  const toast = el("div", { className: cls }, [el("span", { className: "toast-text", text: message }), closeBtn]);

  let dragging = false;
  let startX = 0;
  let offsetX = 0;

  toast.addEventListener("pointerdown", (e) => {
    if (e.target === closeBtn) {
      return;
    }
    dragging = true;
    startX = e.clientX;
    offsetX = 0;
    toast.classList.remove("toast-snapping");
    toast.setPointerCapture(e.pointerId);
  });

  toast.addEventListener("pointermove", (e) => {
    if (!dragging) {
      return;
    }
    offsetX = e.clientX - startX;
    toast.style.transform = `translateX(${offsetX}px)`;
    toast.style.opacity = String(Math.max(0.15, 1 - Math.abs(offsetX) / 160));
  });

  const finishDrag = () => {
    if (!dragging) {
      return;
    }
    dragging = false;
    if (Math.abs(offsetX) > 70) {
      const direction = offsetX >= 0 ? 1 : -1;
      toast.classList.add("toast-snapping");
      toast.style.transform = `translateX(${direction * 120}%)`;
      toast.style.opacity = "0";
      setTimeout(removeToast, 180);
    } else {
      toast.classList.add("toast-snapping");
      toast.style.transform = "translateX(0)";
      toast.style.opacity = "1";
    }
  };

  toast.addEventListener("pointerup", finishDrag);
  toast.addEventListener("pointercancel", finishDrag);

  container.appendChild(toast);
  timerId = setTimeout(removeToast, durationMs);
}

export function openModal(contentNode) {
  const root = document.getElementById("modal-root");
  if (!root) {
    return;
  }
  clear(root);
  const box = el("div", { className: "modal-box" }, [contentNode]);
  root.appendChild(box);
  root.classList.remove("hidden");
  root.onclick = (event) => {
    if (event.target === root) {
      closeModal();
    }
  };
}

export function closeModal() {
  const root = document.getElementById("modal-root");
  if (!root) {
    return;
  }
  clear(root);
  root.classList.add("hidden");
}

export function capitalizeFirst(raw) {
  const value = String(raw || "");
  if (!value) {
    return "";
  }
  return value.charAt(0).toLocaleUpperCase() + value.slice(1);
}

export function formatPlayerName(raw) {
  return capitalizeFirst(
    String(raw || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 24)
  );
}

export function scrollToAnchor(anchor) {
  requestAnimationFrame(() => {
    const target = document.querySelector(`[data-scroll-anchor="${anchor}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

export function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function wrapClearableInput(input, onClear) {
  const clearBtn = el("button", {
    type: "button",
    className: "input-clear-btn",
    "aria-label": "Clear",
    text: "×"
  });
  const syncVisibility = () => {
    clearBtn.classList.toggle("hidden", !input.value);
  };
  clearBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
  });
  clearBtn.addEventListener("click", () => {
    input.value = "";
    syncVisibility();
    if (typeof onClear === "function") {
      onClear();
    }
    input.focus({ preventScroll: true });
  });
  input.addEventListener("input", syncVisibility);
  syncVisibility();
  const wrap = el("div", { className: "input-clear-wrap" }, [input, clearBtn]);
  wrap.syncClear = syncVisibility;
  return wrap;
}

export function appendInlineCode(target, rawText, codeClass = "changelog-code") {
  const parts = String(rawText || "").split(/(`[^`]+`)/g);
  for (const part of parts) {
    if (!part) {
      continue;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      target.appendChild(el("code", { className: codeClass, text: part.slice(1, -1) }));
    } else {
      target.appendChild(document.createTextNode(part));
    }
  }
}

export function buildBarRow(label, count, total, tone = "primary", unit = "") {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const fill = el("div", { className: `stats-bar-fill fill-${tone}` });
  fill.style.width = `${pct}%`;
  const badgeCls = tone === "primary" ? "badge slider-badge-primary" : `badge badge-${tone}`;
  const valueText = unit ? `${count} ${unit} (${pct}%)` : `${count} (${pct}%)`;
  return el("div", { className: "stats-bar-row" }, [
    el("div", { className: "row space-between" }, [
      el("span", { text: label }),
      el("span", { className: badgeCls, text: valueText })
    ]),
    el("div", { className: "stats-bar-track" }, [fill])
  ]);
}
