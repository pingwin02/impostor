const KEYS = {
  LANG: "impostor_lang",
  NAME: "impostor_name",
  SESSION: "impostor_session",
  THEME: "impostor_theme",
  SOUND: "impostor_sound",
  LOCAL_SETUP: "impostor_local_setup",
  LOCAL_SESSION: "impostor_local_session"
};

export function getSavedSoundEnabled() {
  return localStorage.getItem(KEYS.SOUND) !== "0";
}

export function saveSoundEnabled(enabled) {
  localStorage.setItem(KEYS.SOUND, enabled ? "1" : "0");
}

export function getSavedTheme() {
  const val = localStorage.getItem(KEYS.THEME);
  return val === "light" ? "light" : "dark";
}

export function saveTheme(theme) {
  localStorage.setItem(KEYS.THEME, theme === "light" ? "light" : "dark");
}

function detectBrowserLanguage() {
  if (typeof navigator === "undefined") {
    return "pl";
  }
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language];
  for (const raw of candidates) {
    const code = String(raw || "")
      .trim()
      .toLowerCase();
    if (code.startsWith("pl")) {
      return "pl";
    }
    if (code.startsWith("en")) {
      return "en";
    }
  }
  return "en";
}

export function getSavedLanguage() {
  const val = localStorage.getItem(KEYS.LANG);
  if (val === "pl" || val === "en") {
    return val;
  }
  return detectBrowserLanguage();
}

export function saveLanguage(lang) {
  localStorage.setItem(KEYS.LANG, lang === "en" ? "en" : "pl");
}

export function getSavedName() {
  return localStorage.getItem(KEYS.NAME) || "";
}

export function saveName(name) {
  localStorage.setItem(KEYS.NAME, String(name || "").trim());
}

export function getSavedSession() {
  try {
    const raw = sessionStorage.getItem(KEYS.SESSION);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (parsed && parsed.code && parsed.playerToken) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(code, playerToken) {
  sessionStorage.setItem(KEYS.SESSION, JSON.stringify({ code, playerToken }));
}

export function clearSession() {
  sessionStorage.removeItem(KEYS.SESSION);
  localStorage.removeItem(KEYS.SESSION);
}

export function getSavedLocalSetup() {
  try {
    const raw = localStorage.getItem(KEYS.LOCAL_SETUP);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalSetup(local, active = true) {
  if (!local) {
    return;
  }
  localStorage.setItem(
    KEYS.LOCAL_SETUP,
    JSON.stringify({
      active: Boolean(active),
      players: Array.isArray(local.players) ? local.players : [],
      settings: local.settings || {}
    })
  );
}

export function setLocalSetupActive(active) {
  const saved = getSavedLocalSetup();
  if (!saved) {
    return;
  }
  saved.active = Boolean(active);
  localStorage.setItem(KEYS.LOCAL_SETUP, JSON.stringify(saved));
}

export function getSavedLocalSession() {
  try {
    const raw = localStorage.getItem(KEYS.LOCAL_SESSION);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed && parsed.stage && parsed.stage !== "setup" && parsed.deal ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalSession(local) {
  if (!local || !local.deal || local.stage === "setup") {
    localStorage.removeItem(KEYS.LOCAL_SESSION);
    return;
  }
  localStorage.setItem(
    KEYS.LOCAL_SESSION,
    JSON.stringify({
      stage: local.stage,
      players: Array.isArray(local.players) ? local.players : [],
      usedWords: Array.isArray(local.usedWords) ? local.usedWords : [],
      settings: local.settings || {},
      deal: local.deal,
      passIndex: Number(local.passIndex) || 0,
      hasPeekedCurrent: Boolean(local.hasPeekedCurrent),
      round: Number(local.round) || 1,
      eliminatedIds: Array.isArray(local.eliminatedIds) ? local.eliminatedIds : [],
      discussionStartedAt: local.discussionStartedAt || null,
      selectedVoteId: local.selectedVoteId || null,
      lastVoteResult: local.lastVoteResult || null,
      startedAt: local.startedAt || null,
      durationSeconds: Number(local.durationSeconds) || 0,
      winnerFaction: local.winnerFaction || null,
      winReason: local.winReason || null,
      winnerId: local.winnerId || null,
      playerNotes: local.playerNotes || {}
    })
  );
}

export function clearLocalSession() {
  localStorage.removeItem(KEYS.LOCAL_SESSION);
}
