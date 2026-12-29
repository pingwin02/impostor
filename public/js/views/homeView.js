import { el, capitalizeFirst, wrapClearableInput } from "../utils/dom.js";

function buildRequiredLabel(text) {
  return el("label", { className: "field-label" }, [text, el("span", { className: "field-required", text: "*" })]);
}

function setFieldError(input, errorNode, message) {
  if (message) {
    input.classList.add("input-invalid");
    input.setAttribute("aria-invalid", "true");
    errorNode.textContent = message;
  } else {
    input.classList.remove("input-invalid");
    input.removeAttribute("aria-invalid");
    errorNode.textContent = "";
  }
}

export function renderHomeView({
  lang,
  initialName,
  initialCode,
  mode,
  onHost,
  onJoin,
  onLocal,
  onModeChange,
  onClearName,
  t
}) {
  let currentName = capitalizeFirst(initialName || "");
  let currentCode = initialCode || "";

  const nameError = el("span", { className: "field-error" });
  const nameInput = el("input", {
    type: "text",
    className: "input",
    maxlength: "24",
    autocapitalize: "words",
    enterkeyhint: "go",
    value: currentName,
    placeholder: t("nicknamePlaceholder"),
    onInput: (e) => {
      const formatted = capitalizeFirst(e.target.value);
      if (e.target.value !== formatted) {
        e.target.value = formatted;
      }
      currentName = formatted;
      if (currentName.trim()) {
        setFieldError(nameInput, nameError, "");
      }
    }
  });
  const nameInputWrap = wrapClearableInput(nameInput, () => {
    currentName = "";
    if (typeof onClearName === "function") {
      onClearName();
    }
  });

  const hero = el("section", { className: "card hero-card" }, [
    el("h1", { className: "hero-title", text: t("appTitle") }),
    el("p", { className: "hero-subtitle", text: t("heroSubtitle") })
  ]);

  if (mode === "join") {
    const codeError = el("span", { className: "field-error" });
    const codeInput = el("input", {
      type: "text",
      inputmode: "numeric",
      pattern: "[0-9]*",
      maxlength: "6",
      className: "input code-input",
      value: currentCode,
      placeholder: "000000",
      onInput: (e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
        e.target.value = digits;
        currentCode = digits;
        if (digits.length === 6) {
          setFieldError(codeInput, codeError, "");
        }
      }
    });

    const form = el(
      "form",
      {
        className: "card stack",
        onSubmit: (e) => {
          e.preventDefault();
          const codeOk = currentCode.length === 6;
          const nameOk = Boolean(currentName.trim());
          setFieldError(codeInput, codeError, codeOk ? "" : t("errors.invalid_code"));
          setFieldError(nameInput, nameError, nameOk ? "" : t("errors.invalid_name"));
          if (!codeOk) {
            codeInput.focus({ preventScroll: true });
            return;
          }
          if (!nameOk) {
            nameInput.focus({ preventScroll: true });
            return;
          }
          onJoin(currentCode, currentName);
        }
      },
      [
        el("div", { className: "field" }, [buildRequiredLabel(t("roomCodeLabel")), codeInput, codeError]),
        el("div", { className: "field" }, [buildRequiredLabel(t("nicknameLabel")), nameInputWrap, nameError]),
        el("button", { type: "submit", className: "btn btn-primary btn-block", text: t("joinBtn") }),
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: `← ${t("back")}`,
          onClick: () => onModeChange("menu")
        })
      ]
    );
    return el("div", { className: "stack" }, [hero, form]);
  }

  const menuCard = el(
    "form",
    {
      className: "card stack",
      onSubmit: (e) => {
        e.preventDefault();
        if (!currentName.trim()) {
          setFieldError(nameInput, nameError, t("errors.invalid_name"));
          nameInput.focus({ preventScroll: true });
          return;
        }
        onHost(currentName);
      }
    },
    [
      el("div", { className: "field" }, [buildRequiredLabel(t("nicknameLabel")), nameInputWrap, nameError]),
      el("button", {
        type: "submit",
        className: "btn btn-primary btn-block",
        text: `🎮 ${t("hostGame")}`
      }),
      el("button", {
        type: "button",
        className: "btn btn-secondary btn-block",
        text: `🔑 ${t("joinGame")}`,
        onClick: () => onModeChange("join", currentName)
      }),
      el("div", { className: "divider" }),
      el("button", {
        type: "button",
        className: "btn btn-secondary btn-block",
        text: `📱 ${t("passAndPlay")}`,
        onClick: () => onLocal()
      })
    ]
  );

  return el("div", { className: "stack", dataset: { lang } }, [hero, menuCard]);
}
