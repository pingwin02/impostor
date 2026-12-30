import { getSavedSoundEnabled } from "./storage.js";

let audioCtx = null;

function getAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    return null;
  }
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockSound() {
  getAudioContext();
}

function playToneSequence(notes, enabled = getSavedSoundEnabled()) {
  if (!enabled) {
    return;
  }
  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }
    const baseTime = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type || "sine";
      osc.frequency.setValueAtTime(note.freq, baseTime + note.start);
      gain.gain.setValueAtTime(0.0001, baseTime + note.start);
      gain.gain.exponentialRampToValueAtTime(note.gain || 0.11, baseTime + note.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + note.start + note.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(baseTime + note.start);
      osc.stop(baseTime + note.start + note.duration + 0.02);
    }
  } catch {
    return;
  }
}

export function playJoinSound(enabled) {
  playToneSequence(
    [
      { freq: 523.25, start: 0, duration: 0.12 },
      { freq: 659.25, start: 0.09, duration: 0.18 }
    ],
    enabled
  );
}

export function playLeaveSound(enabled) {
  playToneSequence(
    [
      { freq: 440, start: 0, duration: 0.12 },
      { freq: 329.63, start: 0.09, duration: 0.2 }
    ],
    enabled
  );
}

export function playAddSound(enabled) {
  playToneSequence([{ freq: 698.46, start: 0, duration: 0.09, gain: 0.08 }], enabled);
}

export function playStartSound(enabled) {
  playToneSequence(
    [
      { freq: 523.25, start: 0, duration: 0.14, type: "triangle", gain: 0.12 },
      { freq: 659.25, start: 0.09, duration: 0.16, type: "triangle", gain: 0.12 },
      { freq: 783.99, start: 0.18, duration: 0.28, type: "triangle", gain: 0.14 }
    ],
    enabled
  );
}

export function playGameOverSound(enabled) {
  playToneSequence(
    [
      { freq: 523.25, start: 0, duration: 0.14, type: "triangle", gain: 0.12 },
      { freq: 659.25, start: 0.1, duration: 0.14, type: "triangle", gain: 0.12 },
      { freq: 783.99, start: 0.2, duration: 0.16, type: "triangle", gain: 0.13 },
      { freq: 1046.5, start: 0.32, duration: 0.36, type: "triangle", gain: 0.15 }
    ],
    enabled
  );
}

export function playLobbySound(enabled) {
  playToneSequence(
    [
      { freq: 659.25, start: 0, duration: 0.12, gain: 0.09 },
      { freq: 523.25, start: 0.09, duration: 0.14, gain: 0.09 },
      { freq: 392.0, start: 0.18, duration: 0.22, gain: 0.09 }
    ],
    enabled
  );
}

export function playDiscussionSound(enabled) {
  playToneSequence(
    [
      { freq: 392.0, start: 0, duration: 0.14, type: "sine", gain: 0.1 },
      { freq: 523.25, start: 0.11, duration: 0.24, type: "sine", gain: 0.11 }
    ],
    enabled
  );
}

export function playVotingSound(enabled) {
  playToneSequence(
    [
      { freq: 659.25, start: 0, duration: 0.1, type: "triangle", gain: 0.11 },
      { freq: 493.88, start: 0.09, duration: 0.1, type: "triangle", gain: 0.1 },
      { freq: 659.25, start: 0.19, duration: 0.2, type: "triangle", gain: 0.12 }
    ],
    enabled
  );
}

export function playVoteResultSound(enabled) {
  playToneSequence(
    [
      { freq: 293.66, start: 0, duration: 0.16, type: "triangle", gain: 0.12 },
      { freq: 220.0, start: 0.14, duration: 0.3, type: "triangle", gain: 0.13 }
    ],
    enabled
  );
}

export function playNewRoundSound(enabled) {
  playToneSequence(
    [
      { freq: 440.0, start: 0, duration: 0.12, type: "triangle", gain: 0.1 },
      { freq: 554.37, start: 0.09, duration: 0.12, type: "triangle", gain: 0.11 },
      { freq: 659.25, start: 0.18, duration: 0.26, type: "triangle", gain: 0.12 }
    ],
    enabled
  );
}

export function playAlertSound(enabled) {
  playToneSequence(
    [
      { freq: 880.0, start: 0, duration: 0.11, type: "triangle", gain: 0.12 },
      { freq: 698.46, start: 0.1, duration: 0.11, type: "triangle", gain: 0.11 },
      { freq: 880.0, start: 0.2, duration: 0.22, type: "triangle", gain: 0.13 }
    ],
    enabled
  );
}
