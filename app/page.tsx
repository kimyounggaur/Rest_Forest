"use client";
/* eslint-disable @next/next/no-img-element -- Supplied full-bleed game artwork stays as static public assets. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type EventKind = "note" | "rest";
type EventUnits = 4 | 8 | 16;
type VisualGuide = "full" | "reduced" | "audio-first";

type RhythmEvent = {
  kind: EventKind;
  units: EventUnits;
  beatStart: number;
  expectedInput?: "tap";
};

type RestForestLevel = {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  device: string;
  bpm: number;
  meter: "4/4";
  events: RhythmEvent[];
  visualGuide: VisualGuide;
  puzzle: { restChoices: number[]; answerUnits: number };
  tip: string;
};

type Judgement = "perfect" | "good" | "miss";
type GameMode = "home" | "demo" | "play" | "result";
type Feedback = { label: string; tone: "good" | "rest" | "warn" | "miss" } | null;

type RunStats = {
  noteResults: Record<number, Judgement>;
  restResults: Record<number, "safe" | "false">;
};

type RunSummary = {
  performance: number;
  perfect: number;
  good: number;
  miss: number;
  restSafe: number;
  restFalse: number;
};

type Settings = {
  audioOffset: number;
  soundOn: boolean;
  vibrationOn: boolean;
  lowSensory: boolean;
};

const LEVELS: RestForestLevel[] = [
  {
    id: "quiet-mushroom",
    number: 1,
    title: "잠자는 버섯길",
    subtitle: "음 · 음 · 쉼 · 음",
    device: "잠자는 버섯",
    bpm: 96,
    meter: "4/4",
    events: [
      { kind: "note", units: 4, beatStart: 0, expectedInput: "tap" },
      { kind: "note", units: 4, beatStart: 1, expectedInput: "tap" },
      { kind: "rest", units: 4, beatStart: 2 },
      { kind: "note", units: 4, beatStart: 3, expectedInput: "tap" },
    ],
    visualGuide: "full",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 1 },
    tip: "4분쉼표는 한 박만큼 숲을 쉬게 해요.",
  },
  {
    id: "thorn-gate",
    number: 2,
    title: "가시 덩굴 문",
    subtitle: "음 · 쉼 · 음 · 음",
    device: "가시 덩굴",
    bpm: 100,
    meter: "4/4",
    events: [
      { kind: "note", units: 4, beatStart: 0, expectedInput: "tap" },
      { kind: "rest", units: 4, beatStart: 1 },
      { kind: "note", units: 4, beatStart: 2, expectedInput: "tap" },
      { kind: "note", units: 4, beatStart: 3, expectedInput: "tap" },
    ],
    visualGuide: "full",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 1 },
    tip: "쉼표의 위치가 바뀌어도 길이는 그대로 한 박이에요.",
  },
  {
    id: "mist-bridge",
    number: 3,
    title: "긴 안개 다리",
    subtitle: "음 · 2박 쉼 · 음",
    device: "긴 안개 다리",
    bpm: 88,
    meter: "4/4",
    events: [
      { kind: "note", units: 4, beatStart: 0, expectedInput: "tap" },
      { kind: "rest", units: 8, beatStart: 1 },
      { kind: "note", units: 4, beatStart: 3, expectedInput: "tap" },
    ],
    visualGuide: "full",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 2 },
    tip: "2분쉼표는 두 박 동안 길게 숨을 고르는 표시예요.",
  },
  {
    id: "whole-forest",
    number: 4,
    title: "고요한 숲 전체",
    subtitle: "한 마디 쉼",
    device: "숲 전체 정지",
    bpm: 78,
    meter: "4/4",
    events: [{ kind: "rest", units: 16, beatStart: 0 }],
    visualGuide: "full",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 4 },
    tip: "온쉼표는 4/4 한 마디 전체를 조용히 채워요.",
  },
  {
    id: "moving-platforms",
    number: 5,
    title: "이동 발판 숲",
    subtitle: "음표 · 쉼표 혼합",
    device: "이동 발판",
    bpm: 104,
    meter: "4/4",
    events: [
      { kind: "note", units: 4, beatStart: 0, expectedInput: "tap" },
      { kind: "rest", units: 4, beatStart: 1 },
      { kind: "note", units: 4, beatStart: 2, expectedInput: "tap" },
      { kind: "rest", units: 4, beatStart: 3 },
    ],
    visualGuide: "reduced",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 1 },
    tip: "한 마디 안에서 소리와 침묵의 길이를 모두 더해 보세요.",
  },
  {
    id: "night-listen",
    number: 6,
    title: "야간 숲 듣기",
    subtitle: "소리만 따라가기",
    device: "야간 숲",
    bpm: 92,
    meter: "4/4",
    events: [
      { kind: "note", units: 4, beatStart: 0, expectedInput: "tap" },
      { kind: "note", units: 4, beatStart: 1, expectedInput: "tap" },
      { kind: "rest", units: 8, beatStart: 2 },
    ],
    visualGuide: "audio-first",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 2 },
    tip: "눈앞의 길이 사라져도 오디오 시계는 계속 흐르고 있어요.",
  },
  {
    id: "rest-cards",
    number: 7,
    title: "쉼표 카드 정원",
    subtitle: "쉼표 카드 배치",
    device: "적 순찰 퍼즐",
    bpm: 108,
    meter: "4/4",
    events: [
      { kind: "note", units: 4, beatStart: 0, expectedInput: "tap" },
      { kind: "rest", units: 4, beatStart: 1 },
      { kind: "rest", units: 4, beatStart: 2 },
      { kind: "note", units: 4, beatStart: 3, expectedInput: "tap" },
    ],
    visualGuide: "reduced",
    puzzle: { restChoices: [1, 2, 4], answerUnits: 2 },
    tip: "쉼표 두 장을 이어 붙이면 두 박의 고요한 길이 돼요.",
  },
];

const DEFAULT_SETTINGS: Settings = {
  audioOffset: 0,
  soundOn: true,
  vibrationOn: false,
  lowSensory: false,
};

const unitsToBeats = (units: EventUnits) => units / 4;
const eventDurationMs = (event: RhythmEvent, bpm: number) =>
  unitsToBeats(event.units) * (60_000 / bpm);
const totalBeats = (level: RestForestLevel) =>
  Math.max(...level.events.map((event) => event.beatStart + unitsToBeats(event.units)), 4);
const formatOffset = (value: number) => (value > 0 ? `+${value}` : `${value}`);

function getInitialStats(): RunStats {
  return { noteResults: {}, restResults: {} };
}

function AppMark() {
  return (
    <div className="app-mark" aria-label="멜로디아 쉼표 숲">
      <span className="mark-orbit mark-orbit-one" />
      <span className="mark-orbit mark-orbit-two" />
      <span className="mark-dot" />
    </div>
  );
}

function Icon({ name }: { name: "sound" | "vibration" | "moon" | "leaf" | "back" | "spark" }) {
  const paths = {
    sound: "◖))",
    vibration: "⌁",
    moon: "☾",
    leaf: "⌁",
    back: "←",
    spark: "✦",
  };
  return <span className={`icon icon-${name}`} aria-hidden="true">{paths[name]}</span>;
}

export default function Home() {
  const [mode, setMode] = useState<GameMode>("home");
  const [levelIndex, setLevelIndex] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [runStats, setRunStats] = useState<RunStats>(getInitialStats);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [theoryChoice, setTheoryChoice] = useState<number | null>(null);
  const [applicationChoice, setApplicationChoice] = useState<number | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [bestScores, setBestScores] = useState<Record<string, number>>({});

  const audioRef = useRef<AudioContext | null>(null);
  const demoStartRef = useRef(0);
  const runStartRef = useRef(0);
  const runStatsRef = useRef<RunStats>(getInitialStats());
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoFinishedRef = useRef(false);
  const runFinishedRef = useRef(false);
  const settingsHydratedRef = useRef(false);
  const level = LEVELS[levelIndex];
  const beatMs = 60_000 / level.bpm;
  const durationMs = totalBeats(level) * beatMs;

  const showFeedback = useCallback((next: Feedback) => {
    setFeedback(next);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    if (next) {
      feedbackTimerRef.current = setTimeout(() => setFeedback(null), 720);
    }
  }, []);

  useEffect(() => {
    try {
      const storedSettings = window.localStorage.getItem("rest-forest-settings-v1");
      const storedScores = window.localStorage.getItem("rest-forest-scores-v1");
      if (storedSettings) window.setTimeout(() => setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(storedSettings) }), 0);
      if (storedScores) window.setTimeout(() => setBestScores(JSON.parse(storedScores)), 0);
    } catch {
      // Local progress is optional; the game stays playable when storage is blocked.
    }
    settingsHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!settingsHydratedRef.current) return;
    window.localStorage.setItem("rest-forest-settings-v1", JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    if (!settingsHydratedRef.current) return;
    window.localStorage.setItem("rest-forest-scores-v1", JSON.stringify(bestScores));
  }, [bestScores]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      audioRef.current?.close();
    };
  }, []);

  const ensureAudio = useCallback(async () => {
    if (typeof window === "undefined") return null;
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioRef.current) audioRef.current = new AudioContextClass();
    if (audioRef.current.state === "suspended") await audioRef.current.resume();
    return audioRef.current;
  }, []);

  const scheduleTimeline = useCallback(
    (ctx: AudioContext, startAt: number) => {
      if (!settings.soundOn) return;
      level.events.forEach((event, index) => {
        if (event.kind !== "note") return;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = 296 + (index % 3) * 56;
        gain.gain.setValueAtTime(0.0001, startAt + event.beatStart * beatMs / 1000);
        gain.gain.exponentialRampToValueAtTime(0.15, startAt + event.beatStart * beatMs / 1000 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + event.beatStart * beatMs / 1000 + 0.16);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(startAt + event.beatStart * beatMs / 1000);
        oscillator.stop(startAt + event.beatStart * beatMs / 1000 + 0.19);
      });
      const pulse = ctx.createOscillator();
      const pulseGain = ctx.createGain();
      pulse.type = "sine";
      pulse.frequency.value = 148;
      pulseGain.gain.setValueAtTime(0.0001, startAt);
      pulseGain.gain.exponentialRampToValueAtTime(0.06, startAt + 0.02);
      pulseGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.12);
      pulse.connect(pulseGain).connect(ctx.destination);
      pulse.start(startAt);
      pulse.stop(startAt + 0.15);
    },
    [beatMs, level, settings.soundOn],
  );

  const startDemo = useCallback(async () => {
    const ctx = await ensureAudio();
    const startAt = (ctx?.currentTime ?? 0) + 0.45;
    demoStartRef.current = startAt;
    demoFinishedRef.current = false;
    setElapsedMs(0);
    setFeedback(null);
    if (ctx) scheduleTimeline(ctx, startAt);
    setMode("demo");
  }, [ensureAudio, scheduleTimeline]);

  const startPlay = useCallback(async () => {
    const ctx = await ensureAudio();
    const startAt = (ctx?.currentTime ?? 0) + 0.45;
    runStartRef.current = startAt;
    runFinishedRef.current = false;
    const emptyStats = getInitialStats();
    runStatsRef.current = emptyStats;
    setRunStats(emptyStats);
    setElapsedMs(0);
    setFeedback(null);
    if (ctx) scheduleTimeline(ctx, startAt);
    setMode("play");
  }, [ensureAudio, scheduleTimeline]);

  const updateStats = useCallback((updater: (stats: RunStats) => RunStats) => {
    const next = updater(runStatsRef.current);
    runStatsRef.current = next;
    setRunStats(next);
  }, []);

  const finishRun = useCallback(() => {
    if (runFinishedRef.current) return;
    runFinishedRef.current = true;
    const stats = runStatsRef.current;
    const noteEvents = level.events.filter((event) => event.kind === "note");
    const restEvents = level.events.filter((event) => event.kind === "rest");
    const points = noteEvents.reduce((sum, _, index) => {
      const result = stats.noteResults[index];
      return sum + (result === "perfect" ? 1 : result === "good" ? 0.78 : 0);
    }, 0);
    const restPoints = restEvents.reduce((sum, _, index) => sum + (stats.restResults[index] === "safe" ? 1 : 0), 0);
    const performance = Math.round(((points + restPoints) / Math.max(1, noteEvents.length + restEvents.length)) * 100);
    setRunSummary({
      performance,
      perfect: Object.values(stats.noteResults).filter((result) => result === "perfect").length,
      good: Object.values(stats.noteResults).filter((result) => result === "good").length,
      miss: noteEvents.length - Object.keys(stats.noteResults).length + Object.values(stats.noteResults).filter((result) => result === "miss").length,
      restSafe: Object.values(stats.restResults).filter((result) => result === "safe").length,
      restFalse: Object.values(stats.restResults).filter((result) => result === "false").length,
    });
    setTheoryChoice(null);
    setApplicationChoice(null);
    setMode("result");
  }, [level]);

  const handleTap = useCallback(() => {
    if (mode !== "play") return;
    const ctx = audioRef.current;
    const rawNow = ctx ? (ctx.currentTime - runStartRef.current) * 1000 : elapsedMs;
    const now = rawNow + settings.audioOffset;
    const restIndex = level.events.findIndex((event, index) => {
      if (event.kind !== "rest" || runStatsRef.current.restResults[index]) return false;
      const start = event.beatStart * beatMs;
      const end = start + eventDurationMs(event, level.bpm);
      return now >= start - 130 && now <= end + 80;
    });
    if (restIndex >= 0) {
      updateStats((stats) => ({ ...stats, restResults: { ...stats.restResults, [restIndex]: "false" } }));
      showFeedback({ label: "쉼표가 깜짝!", tone: "warn" });
      if (settings.vibrationOn && navigator.vibrate) navigator.vibrate([18, 24, 18]);
      return;
    }

    let closestIndex = -1;
    let closestDistance = Number.POSITIVE_INFINITY;
    level.events.forEach((event, index) => {
      if (event.kind !== "note" || runStatsRef.current.noteResults[index]) return;
      const distance = Math.abs(now - event.beatStart * beatMs);
      if (distance < closestDistance) {
        closestIndex = index;
        closestDistance = distance;
      }
    });
    if (closestIndex < 0 || closestDistance > 130) {
      showFeedback({ label: "다음 박을 기다려요", tone: "warn" });
      return;
    }
    const judgement: Judgement = closestDistance <= 70 ? "perfect" : "good";
    updateStats((stats) => ({ ...stats, noteResults: { ...stats.noteResults, [closestIndex]: judgement } }));
    showFeedback({ label: judgement === "perfect" ? "PERFECT" : "GOOD", tone: "good" });
    if (settings.vibrationOn && navigator.vibrate) navigator.vibrate(judgement === "perfect" ? 10 : 18);
  }, [beatMs, elapsedMs, level, mode, settings.audioOffset, settings.vibrationOn, showFeedback, updateStats]);

  useEffect(() => {
    if (mode !== "demo" && mode !== "play") return;
    let raf = 0;
    const tick = () => {
      const ctx = audioRef.current;
      const startAt = mode === "demo" ? demoStartRef.current : runStartRef.current;
      const nextElapsed = ctx ? Math.max(0, (ctx.currentTime - startAt) * 1000) : elapsedMs + 16;
      setElapsedMs(nextElapsed);

      if (mode === "play") {
        level.events.forEach((event, index) => {
          const start = event.beatStart * beatMs;
          const end = start + eventDurationMs(event, level.bpm);
          if (event.kind === "note" && nextElapsed > start + 130 && !runStatsRef.current.noteResults[index]) {
            updateStats((stats) => ({ ...stats, noteResults: { ...stats.noteResults, [index]: "miss" } }));
          }
          if (event.kind === "rest" && nextElapsed > end + 80 && !runStatsRef.current.restResults[index]) {
            updateStats((stats) => ({ ...stats, restResults: { ...stats.restResults, [index]: "safe" } }));
            if (settings.vibrationOn && navigator.vibrate) navigator.vibrate(8);
          }
        });
        if (nextElapsed > durationMs + 520) finishRun();
      }

      if (mode === "demo" && nextElapsed > durationMs + 520 && !demoFinishedRef.current) {
        demoFinishedRef.current = true;
        startPlay();
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [beatMs, durationMs, elapsedMs, finishRun, level, mode, settings.vibrationOn, startPlay, updateStats]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (mode === "play") {
        event.preventDefault();
        handleTap();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleTap, mode]);

  const activeEvent = useMemo(() => {
    const currentBeat = elapsedMs / beatMs;
    return level.events.find((event) => currentBeat >= event.beatStart && currentBeat < event.beatStart + unitsToBeats(event.units));
  }, [beatMs, elapsedMs, level]);

  const theoryScore = theoryChoice === null ? 0 : theoryChoice === 1 ? 100 : 0;
  const applicationScore = applicationChoice === null ? 0 : applicationChoice === level.puzzle.answerUnits ? 100 : 0;
  const finalScore = runSummary ? Math.round(runSummary.performance * 0.55 + theoryScore * 0.3 + applicationScore * 0.15) : 0;
  const completionReady = theoryChoice !== null && applicationChoice !== null;

  const chooseLevel = (index: number) => {
    setLevelIndex(index);
    setMode("home");
    setRunSummary(null);
    setFeedback(null);
  };

  const resetToHome = () => {
    setMode("home");
    setElapsedMs(0);
    setRunSummary(null);
    setFeedback(null);
    setTheoryChoice(null);
    setApplicationChoice(null);
  };

  const saveScoreIfComplete = useCallback((nextTheory: number | null, nextApplication: number | null) => {
    if (!runSummary || nextTheory === null || nextApplication === null) return;
    const nextTheoryScore = nextTheory === 1 ? 100 : 0;
    const nextApplicationScore = nextApplication === level.puzzle.answerUnits ? 100 : 0;
    const nextFinalScore = Math.round(runSummary.performance * 0.55 + nextTheoryScore * 0.3 + nextApplicationScore * 0.15);
    setBestScores((scores) => ({ ...scores, [level.id]: Math.max(scores[level.id] ?? 0, nextFinalScore) }));
  }, [level.id, level.puzzle.answerUnits, runSummary]);

  const motionReference = level.number <= 3
    ? "/images/rest-forest/forest-motion-standard.png"
    : "/images/rest-forest/forest-motion-reduced.png";
  const motionLabel = level.number <= 3 ? "STANDARD MOTION · 1–3" : "REDUCED MOTION · 4–6";

  return (
    <main className={settings.lowSensory ? "site-shell low-sensory" : "site-shell"} data-mode={mode}>
      <div className="grain" aria-hidden="true" />
      <header className="topbar">
        <button className="brand-button" onClick={resetToHome} aria-label="쉼표 숲 홈으로">
          <AppMark />
          <span><strong>쉼표 숲</strong><small>RHYTHM FOREST · CHAPTER 03</small></span>
        </button>
        <div className="top-actions">
          <span className="clock-chip"><span className="live-dot" /> AUDIO CLOCK · {level.bpm} BPM</span>
          <button className="icon-button" onClick={() => setSettingsOpen(true)} aria-label="게임 설정 열기">⚙</button>
        </div>
      </header>

      {mode === "home" && (
        <section className="home-layout remaster-home">
          <div className="map-command-bar">
            <div className="map-command-copy">
              <span className="section-kicker">TAP INSIDE A REST · CHAPTER 03</span>
              <h1>멈추는 순간에도 <em>음악은 계속돼요.</em></h1>
              <p>박자 숲의 수호자가 되어 소리와 고요 사이의 길을 건너세요. <b>4분쉼표</b>는 한 박, 2분쉼표는 두 박, 온쉼표는 한 마디를 쉬게 해요.</p>
            </div>
            <div className="map-command-actions">
              <button className="primary-button" onClick={startDemo}><span>숲으로 들어가기</span><span className="button-arrow">♪</span></button>
              <button className="secondary-button" onClick={() => setShowHelp((value) => !value)}>게임 방법 <span>?</span></button>
            </div>
          </div>

          {showHelp && <div className="help-card"><strong>한 손으로 플레이</strong><span>음표 박에는 <b>톡!</b> 또는 Space를 누르고, 쉼표 박에는 손을 가만히 두세요.</span></div>}

          <div className="map-guides" aria-label="레벨 가이드">
            <div className="notation-chip"><span className="mini-medallion">★</span><span className="notation-note">♪</span><span className="notation-bars">♪ · 𝄽 · ♪ · 𝄼 · ♪</span></div>
            <span className="guide-pill standard">★ STANDARD MOTION (1–3)</span>
            <span className="guide-pill reduced">★ REDUCED MOTION (4–6)</span>
            <span className="guide-count">{Object.keys(bestScores).length}개 기록</span>
          </div>

          <div className="level-section">
            <div className="section-heading"><div><span className="section-kicker">FOREST MAP</span><h2>쉼표 숲 지도</h2></div><span>별 메달을 눌러 다음 길을 선택하세요</span></div>
            <div className="level-grid remaster-level-grid">
              {LEVELS.map((item, index) => {
                const isBonus = index === LEVELS.length - 1;
                const previewStyle = !isBonus ? { "--stage-position": `${index * 20}%` } as React.CSSProperties : undefined;
                return (
                  <button key={item.id} className={`level-card remaster-level-card ${index === levelIndex ? "selected" : ""} ${isBonus ? "bonus" : ""}`} onClick={() => chooseLevel(index)} aria-pressed={index === levelIndex}>
                    <span className={`level-number ${item.number <= 3 ? "standard" : "reduced"}`}>{item.number}</span>
                    <span className="level-art" style={previewStyle} aria-hidden="true"><span className="level-art-shade" /></span>
                    <span className="level-card-text"><strong>{item.title}</strong><small>{item.subtitle}</small></span>
                    <span className="level-status">{bestScores[item.id] ? `${bestScores[item.id]}점` : isBonus ? "BONUS" : index <= 1 ? "OPEN" : "READY"}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="home-bottom-row">
            <div className="forest-route" aria-hidden="true"><span>🍃</span><i>············→</i><span className="route-rest">𝄽</span><i>············→</i><span>🍃</span><b>♪</b><span>🍃</span><i>············→</i><span className="route-alert">!</span><i>············→</i><span>🍃</span></div>
            <aside className="motion-reference-card">
              <div><span className="section-kicker">MOTION REFERENCE</span><strong>{motionLabel}</strong></div>
              <img src={motionReference} alt={`${level.title}의 움직임 예시`} loading="lazy" />
            </aside>
          </div>
        </section>
      )}

      {(mode === "demo" || mode === "play") && (
        <section className="game-layout remaster-game">
          <div className="game-command-bar">
            <button className="back-button" onClick={resetToHome} aria-label="지도으로 돌아가기"><Icon name="back" /></button>
            <div className="game-progress-pill"><span className="mini-medallion">★</span><span>LEVEL {String(level.number).padStart(2, "0")}</span><b>{mode === "demo" ? "TUTORIAL" : "YOUR TURN"}</b></div>
            <div className="game-notation" aria-label="현재 리듬"><span>♪</span><i>·</i><span>𝄽</span><i>·</i><span>♪</span><i>·</i><span>♪</span></div>
            <span className="decorative-pause" aria-hidden="true">Ⅱ</span>
          </div>

          <div className="game-play-surface">
            <div className="game-column">
              <div className="game-heading"><div><span className="section-kicker">{mode === "demo" ? "튜터의 시범" : "리듬을 따라가기"}</span><h1>{mode === "demo" ? "튜터의 발걸음을 들어봐요" : activeEvent?.kind === "rest" ? "고요한 박을 지켜요" : "음표 박에 맞춰 톡!"}</h1></div><span className={`mode-pill ${mode}`}>{mode === "demo" ? "시범" : "PLAY"}</span></div>
              <div className="canvas-frame">
                <ForestCanvas level={level} mode={mode} elapsedMs={elapsedMs} feedback={feedback} activeEvent={activeEvent} lowSensory={settings.lowSensory} onTap={handleTap} />
                <div className={`stage-status ${activeEvent?.kind === "rest" ? "rest" : "note"}`} aria-live="polite"><span>{activeEvent?.kind === "rest" ? "𝄽" : "♪"}</span><b>{mode === "demo" ? "튜터를 관찰하세요" : activeEvent?.kind === "rest" ? "쉼표 · 손을 놓아요" : "음표 · 지금 탭!"}</b></div>
                {mode === "play" && <button className="tap-button" onPointerDown={(event) => { event.preventDefault(); handleTap(); }} aria-label="음표 박에 맞춰 누르기"><span>톡!</span><small>SPACE</small></button>}
              </div>
              <div className="game-control-bar"><div className="instruction"><span className="instruction-icon">{mode === "demo" ? "◌" : "✣"}</span><span>{mode === "demo" ? "시범이 끝나면 바로 당신 차례가 시작돼요" : "화면 안을 탭하거나 SPACE로 리듬을 맞춰요"}</span></div></div>
            </div>
          <aside className="game-side-panel">
            <div className="side-card rhythm-card"><div className="card-header"><div><span className="section-kicker">RHYTHM MAP</span><h2>한 마디 타임라인</h2></div><span className="meter-badge">4/4</span></div><RhythmStrip level={level} elapsedMs={elapsedMs} beatMs={beatMs} mode={mode} /></div>
            <div className="side-card lesson-card"><span className="section-kicker">TODAY&apos;S CLUE</span><div className="clue-symbol">{activeEvent?.kind === "rest" ? "𝄽" : "♪"}</div><p>{activeEvent?.kind === "rest" ? `${unitsToBeats(activeEvent.units)}박 동안 고요한 안개가 흐릅니다.` : "발걸음 소리가 들리는 박에만 잎사귀 마법을 써요."}</p></div>
            <div className="side-card score-card"><div className="card-header"><div><span className="section-kicker">LIVE RECORD</span><h2>이번 마디 기록</h2></div><span className="record-dot">REC</span></div><div className="live-metrics"><span><b>{runStats ? Object.values(runStats.noteResults).filter((v) => v === "perfect" || v === "good").length : 0}</b><small>발걸음</small></span><span><b>{runStats ? Object.values(runStats.restResults).filter((v) => v === "safe").length : 0}</b><small>쉼표 지킴</small></span></div><div className="offset-note">오디오 보정 {formatOffset(settings.audioOffset)} ms</div></div>
            <button className="quiet-settings" onClick={() => setSettingsOpen(true)}><Icon name={settings.soundOn ? "sound" : "moon"} /><span>소리·진동·감각 설정</span><span>→</span></button>
          </aside>
          </div>
          <div className="motion-ribbon"><div><span className="section-kicker">PLAY MOTION</span><strong>{motionLabel}</strong></div><img src={motionReference} alt="박자에 따른 숲의 움직임 미리보기" /></div>
        </section>
      )}

      {mode === "result" && runSummary && (
        <section className="result-layout">
          <div className="result-intro"><button className="back-button" onClick={resetToHome} aria-label="지도으로 돌아가기"><Icon name="back" /></button><span className="section-kicker">LEVEL {String(level.number).padStart(2, "0")} · FOREST REPORT</span><h1>숲이 당신의<br /><em>고요를 기억했어요.</em></h1><p>{runSummary.restFalse > 0 ? "쉼표에서 손이 먼저 움직인 순간이 있었어요. 이번에는 안개가 지나갈 때까지 숨을 고르는 연습을 해 볼까요?" : level.tip}</p><div className="result-score"><div className="score-ring" style={{ "--score": `${finalScore * 3.6}deg` } as React.CSSProperties}><span>{completionReady ? finalScore : runSummary.performance}<small>{completionReady ? "FINAL" : "PLAY"}</small></span></div><div><span className="score-label">{completionReady ? "최종 탐험 점수" : "연주 점수"}</span><strong>{completionReady ? "학습 기록이 완성됐어요" : "쉼표의 시간까지 기록했어요"}</strong><p>연주 55% · 이론 30% · 응용 15%</p></div></div></div>
          <div className="result-content"><div className="result-card notation-card"><div className="card-header"><div><span className="section-kicker">NOTATION CHECK</span><h2>기보로 다시 보기</h2></div><span className="bar-total">총 4박</span></div><p className="notation-caption">소리와 침묵을 모두 더하면 정확히 한 마디가 됩니다.</p><NotationRow level={level} /><div className="notation-total"><span>음표·쉼표 길이</span><strong>{level.events.reduce((sum, event) => sum + unitsToBeats(event.units), 0)} / 4박</strong><span className="check-mark">✓</span></div></div>
              <div className="result-card check-card"><div className="card-header"><div><span className="section-kicker">THEORY · 30%</span><h2>쉼표 길이 확인</h2></div><span className={theoryChoice === null ? "pending-badge" : theoryScore ? "correct-badge" : "wrong-badge"}>{theoryChoice === null ? "미완료" : theoryScore ? "정답" : "다시 보기"}</span></div><p>4분쉼표는 몇 박 동안 조용히 있을까요?</p><div className="choice-row">{[1, 2, 4].map((choice) => <button key={choice} className={theoryChoice === choice ? `choice-button ${choice === 1 ? "correct" : "wrong"}` : "choice-button"} onClick={() => { setTheoryChoice(choice); saveScoreIfComplete(choice, applicationChoice); }} aria-pressed={theoryChoice === choice}><strong>{choice}</strong><small>박</small></button>)}</div></div>
            <div className="result-card puzzle-card"><div className="card-header"><div><span className="section-kicker">APPLICATION · 15%</span><h2>쉼표 카드 응용</h2></div><span className="puzzle-badge">{level.device}</span></div><p>순찰하는 정령을 멈추려면 어떤 카드를 놓을까요?</p><div className="rest-card-row">{level.puzzle.restChoices.map((choice) => <button key={choice} className={`rest-choice ${applicationChoice === choice ? choice === level.puzzle.answerUnits ? "correct" : "wrong" : ""}`} onClick={() => { setApplicationChoice(choice); saveScoreIfComplete(theoryChoice, choice); }} aria-pressed={applicationChoice === choice}><span className="rest-card-symbol">{choice === 1 ? "𝄽" : choice === 2 ? "𝄼" : "𝄻"}</span><strong>{choice === 4 ? "온쉼표" : choice === 2 ? "2분쉼표" : "4분쉼표"}</strong><small>{choice === 4 ? "한 마디" : `${choice}박`}</small></button>)}</div></div>
            <div className="result-actions"><button className="secondary-button" onClick={resetToHome}>지도 보기</button><button className="primary-button" onClick={startDemo}><span>한 번 더 연습하기</span><span className="button-arrow">↗</span></button></div>
          </div>
        </section>
      )}

      <footer className="site-footer"><span><span className="footer-dot" /> 개인 기록은 이 기기에만 저장돼요</span><span>멜로디아 · 쉼표의 길이와 침묵</span></footer>

      {settingsOpen && <SettingsModal settings={settings} setSettings={setSettings} onClose={() => setSettingsOpen(false)} />}
    </main>
  );
}

function RhythmStrip({ level, elapsedMs, beatMs, mode }: { level: RestForestLevel; elapsedMs: number; beatMs: number; mode: GameMode }) {
  const currentBeat = elapsedMs / beatMs;
  return <div className="rhythm-strip" aria-label="현재 마디 리듬 타임라인">{level.events.map((event, index) => { const width = unitsToBeats(event.units) / totalBeats(level) * 100; const active = currentBeat >= event.beatStart && currentBeat < event.beatStart + unitsToBeats(event.units); const showRest = mode === "demo" || level.visualGuide === "full"; return <div key={`${event.kind}-${event.beatStart}-${index}`} className={`rhythm-block ${event.kind} ${active ? "active" : ""}`} style={{ width: `${width}%` }}><span>{event.kind === "note" ? "♪" : showRest ? "𝄽" : "·"}</span><small>{event.kind === "note" ? "톡" : `${unitsToBeats(event.units)}박`}</small></div>; })}</div>;
}

function NotationRow({ level }: { level: RestForestLevel }) {
  return <div className="notation-row" aria-label="한 마디 악보">{level.events.map((event, index) => <div key={`${event.kind}-${event.beatStart}-${index}`} className={`notation-event ${event.kind}`}><span>{event.kind === "note" ? "♪" : event.units === 4 ? "𝄽" : event.units === 8 ? "𝄼" : "𝄻"}</span><small>{event.kind === "note" ? "음표" : `${unitsToBeats(event.units)}박 쉼`}</small></div>)}</div>;
}

function SettingsModal({ settings, setSettings, onClose }: { settings: Settings; setSettings: React.Dispatch<React.SetStateAction<Settings>>; onClose: () => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div className="modal-header"><div><span className="section-kicker">FOREST SETTINGS</span><h2 id="settings-title">숲의 감각 설정</h2></div><button className="close-button" onClick={onClose} aria-label="설정 닫기">×</button></div><div className="setting-row"><div><strong>오디오 지연 보정</strong><small>기기마다 다른 소리와 화면의 차이를 맞춰요.</small></div><output>{formatOffset(settings.audioOffset)} ms</output></div><input className="range-input" type="range" min="-200" max="200" step="10" value={settings.audioOffset} onChange={(event) => setSettings((current) => ({ ...current, audioOffset: Number(event.target.value) }))} aria-label="오디오 지연 보정" /><div className="range-labels"><span>-200 ms</span><span>기본 0</span><span>+200 ms</span></div><div className="toggle-list"><button className={`toggle-row ${settings.soundOn ? "on" : ""}`} onClick={() => setSettings((current) => ({ ...current, soundOn: !current.soundOn }))}><span className="toggle-icon"><Icon name={settings.soundOn ? "sound" : "moon"} /></span><span><strong>숲의 소리</strong><small>Web Audio 박자 신호</small></span><span className="switch" /></button><button className={`toggle-row ${settings.vibrationOn ? "on" : ""}`} onClick={() => setSettings((current) => ({ ...current, vibrationOn: !current.vibrationOn }))}><span className="toggle-icon"><Icon name="vibration" /></span><span><strong>진동 보조</strong><small>지원되는 기기에서만 작동</small></span><span className="switch" /></button><button className={`toggle-row ${settings.lowSensory ? "on" : ""}`} onClick={() => setSettings((current) => ({ ...current, lowSensory: !current.lowSensory }))}><span className="toggle-icon"><Icon name="moon" /></span><span><strong>저감각 모드</strong><small>빛나는 효과와 움직임을 줄여요</small></span><span className="switch" /></button></div><button className="primary-button modal-done" onClick={onClose}>설정 저장하기 <span className="button-arrow">✓</span></button></section></div>;
}

function ForestCanvas({ level, mode, elapsedMs, feedback, activeEvent, lowSensory, onTap }: { level: RestForestLevel; mode: "demo" | "play"; elapsedMs: number; feedback: Feedback; activeEvent?: RhythmEvent; lowSensory: boolean; onTap: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const beatMs = 60_000 / level.bpm;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 360 * dpr;
    canvas.height = 640 * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = 360;
    const height = 640;
    const currentBeat = elapsedMs / beatMs;
    const currentIndex = level.events.findIndex((event) => currentBeat >= event.beatStart && currentBeat < event.beatStart + unitsToBeats(event.units));

    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#153a35");
    background.addColorStop(0.62, "#0d2826");
    background.addColorStop(1, "#09191b");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    // The supplied portrait scene is the visual base. Keep this canvas transparent
    // and use it only for live rhythm/feedback effects so the original artwork stays visible.
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 0;
    ctx.fillStyle = "rgba(252, 239, 193, 0.9)";
    ctx.beginPath(); ctx.arc(286, 78, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b4a43";
    ctx.beginPath(); ctx.arc(300, 67, 27, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 18; i += 1) { const x = (i * 67 + 26) % 350; const y = 32 + (i * 41) % 156; ctx.fillStyle = `rgba(251, 232, 166, ${0.2 + (i % 4) * 0.08})`; ctx.fillRect(x, y, 2, 2); }

    drawTree(ctx, 22, 330, 1.08, "#10332f"); drawTree(ctx, 336, 316, 1.18, "#10332f"); drawTree(ctx, 72, 290, 0.74, "#174239"); drawTree(ctx, 285, 300, 0.88, "#174239");
    ctx.fillStyle = "#09201e";
    ctx.beginPath(); ctx.moveTo(0, 362); ctx.quadraticCurveTo(90, 328, 168, 361); ctx.quadraticCurveTo(260, 395, 360, 350); ctx.lineTo(360, 640); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#173f37";
    ctx.beginPath(); ctx.moveTo(0, 428); ctx.quadraticCurveTo(102, 385, 206, 438); ctx.quadraticCurveTo(290, 472, 360, 415); ctx.lineTo(360, 640); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(222, 190, 112, 0.24)"; ctx.lineWidth = 20; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(22, 536); ctx.bezierCurveTo(102, 468, 208, 525, 336, 463); ctx.stroke();
    ctx.strokeStyle = "rgba(249, 218, 133, 0.42)"; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
    ctx.beginPath(); ctx.moveTo(22, 536); ctx.bezierCurveTo(102, 468, 208, 525, 336, 463); ctx.stroke(); ctx.setLineDash([]);

    drawDevice(ctx, level.number, currentIndex >= 0 && activeEvent?.kind === "rest", feedback?.tone === "warn", lowSensory);
    const noteCount = level.events.filter((event) => event.kind === "note").length;
    let passedNotes = 0;
    let movement = 0;
    level.events.forEach((event) => {
      const start = event.beatStart;
      const end = event.beatStart + unitsToBeats(event.units);
      if (event.kind === "note") {
        if (currentBeat >= end) passedNotes += 1;
        else if (currentBeat >= start) movement += (currentBeat - start) / Math.max(0.01, end - start);
      }
    });
    const characterProgress = Math.min(1, (passedNotes + movement) / Math.max(1, noteCount));
    const charX = 34 + characterProgress * 292;
    const charY = 468 + Math.sin(elapsedMs / 220) * (lowSensory ? 0 : mode === "demo" ? 3 : 2);
    drawCharacter(ctx, charX, charY, feedback?.tone === "warn", lowSensory);

    if (!lowSensory) {
      for (let i = 0; i < 7; i += 1) { const x = 24 + ((i * 77 + elapsedMs / (35 + i * 4)) % 320); const y = 226 + (i * 36) % 120; ctx.fillStyle = `rgba(235, 220, 133, ${0.14 + Math.abs(Math.sin(elapsedMs / 440 + i)) * 0.26})`; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); }
    }

    ctx.fillStyle = "rgba(5, 18, 19, 0.64)"; roundRect(ctx, 18, 18, 142, 32, 16); ctx.fill();
    ctx.fillStyle = "#f7e9ba"; ctx.font = "600 12px Pretendard, sans-serif"; ctx.fillText(mode === "demo" ? "✦ 튜터의 시범" : "✦ 당신의 차례", 32, 39);
    const guideVisible = mode === "demo" || level.visualGuide === "full";
    if (guideVisible) {
      ctx.fillStyle = "rgba(7, 23, 24, 0.7)"; roundRect(ctx, 18, 76, 324, 70, 18); ctx.fill();
      ctx.fillStyle = "#f8edc7"; ctx.font = "700 11px Pretendard, sans-serif"; ctx.fillText("ONE BAR · 4/4", 34, 99);
      level.events.forEach((event, index) => { const x = 38 + (event.beatStart / 4) * 284; const active = index === currentIndex; ctx.fillStyle = active ? "#f5b16d" : event.kind === "rest" ? "#a9d3bc" : "#f7e9ba"; ctx.font = `${active ? "700" : "500"} 24px serif`; ctx.fillText(event.kind === "note" ? "♪" : event.units === 16 ? "𝄻" : event.units === 8 ? "𝄼" : "𝄽", x, 129); ctx.fillStyle = "rgba(244, 231, 190, 0.48)"; ctx.font = "500 10px Pretendard, sans-serif"; ctx.fillText(event.kind === "rest" ? `${unitsToBeats(event.units)}박 쉼` : "톡", x - 3, 140); });
    } else {
      ctx.fillStyle = "rgba(7, 23, 24, 0.56)"; roundRect(ctx, 18, 76, 205, 48, 16); ctx.fill(); ctx.fillStyle = "#c5dfc7"; ctx.font = "600 11px Pretendard, sans-serif"; ctx.fillText("소리를 따라 고요를 느껴보세요", 34, 105);
    }

    const activeRest = activeEvent?.kind === "rest";
    const pulse = .5 + Math.sin((elapsedMs / beatMs) * Math.PI * 2) * .5;
    const accent = feedback?.tone === "warn" ? "#ed8d75" : activeRest ? "#73b9b2" : "#f1c66f";
    ctx.globalAlpha = lowSensory ? .4 : .76;
    ctx.strokeStyle = accent;
    ctx.lineWidth = activeRest ? 4 : 2;
    ctx.shadowColor = accent;
    ctx.shadowBlur = lowSensory ? 0 : 14 + pulse * 12;
    ctx.beginPath(); ctx.arc(180, 258, 46 + (lowSensory ? 0 : pulse * 5), 0, Math.PI * 2); ctx.stroke();
    if (activeRest) { ctx.globalAlpha = lowSensory ? .1 : .18; ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(180, 258, 56 + pulse * 6, 0, Math.PI * 2); ctx.fill(); }
    if (!lowSensory) { for (let i = 0; i < 8; i += 1) { const x = 35 + ((i * 61 + elapsedMs / (24 + i * 3)) % 286); const y = 155 + (i * 47) % 260; ctx.fillStyle = `rgba(239, 225, 159, ${.16 + Math.abs(Math.sin(elapsedMs / 430 + i)) * .28})`; ctx.beginPath(); ctx.ellipse(x, y, 2.5, 4.5, i, 0, Math.PI * 2); ctx.fill(); } }
    ctx.globalAlpha = .82;
    const progress = Math.min(1, Math.max(0, currentBeat / totalBeats(level)));
    ctx.shadowBlur = 0; ctx.fillStyle = "rgba(20, 31, 31, .35)"; roundRect(ctx, 112, 568, 136, 6, 3); ctx.fill();
    ctx.fillStyle = accent; roundRect(ctx, 112, 568, Math.max(6, 136 * progress), 6, 3); ctx.fill();
    ctx.globalAlpha = 1;

    if (feedback) { const widthByTone = feedback.label.length > 8 ? 196 : 144; ctx.fillStyle = feedback.tone === "warn" ? "#ea9a6c" : feedback.tone === "rest" ? "#b8ddbf" : feedback.tone === "miss" ? "#de6f69" : "#f6c477"; roundRect(ctx, 180 - widthByTone / 2, 174, widthByTone, 42, 21); ctx.fill(); ctx.fillStyle = "#122421"; ctx.font = "800 13px Pretendard, sans-serif"; ctx.textAlign = "center"; ctx.fillText(feedback.label, 180, 200); ctx.textAlign = "left"; }
    ctx.fillStyle = "rgba(246, 231, 190, 0.66)"; ctx.font = "500 11px Pretendard, sans-serif"; ctx.fillText(activeEvent?.kind === "rest" ? "고요한 안개 · 손을 놓아요" : mode === "demo" ? "눈과 귀로 박을 따라가요" : "음표 박에 맞춰 톡!", 24, 608);
  }, [activeEvent, beatMs, elapsedMs, feedback, level, lowSensory, mode]);
  return <div className={`forest-stage-art ${activeEvent?.kind === "rest" ? "is-rest" : "is-note"} ${lowSensory ? "low-sensory" : ""}`}>
    <img src="/images/rest-forest/forest-stage-portrait.png" alt="숲길의 쉼표 문과 리듬 수호자" draggable="false" />
    <canvas ref={canvasRef} className="game-canvas" onPointerDown={(event) => { event.preventDefault(); onTap(); }} aria-label="쉼표 숲 게임 장면. 음표 박에는 탭하고 쉼표 박에는 기다리세요." role="img" />
  </div>;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) { ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.arcTo(x + width, y, x + width, y + height, radius); ctx.arcTo(x + width, y + height, x, y + height, radius); ctx.arcTo(x, y + height, x, y, radius); ctx.arcTo(x, y, x + width, y, radius); ctx.closePath(); }

function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string) { ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.fillStyle = "#0a211f"; ctx.fillRect(-7, 20, 14, 80); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(-54, 6); ctx.lineTo(-26, 6); ctx.lineTo(-70, 55); ctx.lineTo(-23, 55); ctx.lineTo(-58, 94); ctx.lineTo(58, 94); ctx.lineTo(23, 55); ctx.lineTo(70, 55); ctx.lineTo(26, 6); ctx.lineTo(54, 6); ctx.closePath(); ctx.fill(); ctx.restore(); }

function drawDevice(ctx: CanvasRenderingContext2D, level: number, isRest: boolean, isWarn: boolean, lowSensory: boolean) { const x = level === 2 ? 292 : level === 3 ? 250 : level === 4 ? 180 : level === 5 ? 298 : 92; const y = level === 3 ? 438 : level === 4 ? 398 : 446; ctx.save(); ctx.translate(x, y); ctx.fillStyle = isWarn ? "#df7a6f" : isRest ? "#a9d4af" : "#d3a56c"; ctx.globalAlpha = lowSensory ? 0.82 : 1; if (level === 2) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-52, 42); ctx.quadraticCurveTo(-18, -18, 14, 34); ctx.quadraticCurveTo(44, -16, 62, 38); ctx.stroke(); } else if (level === 3) { ctx.fillStyle = "rgba(152, 209, 183, 0.23)"; ctx.beginPath(); ctx.ellipse(0, 4, 64, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#9bcfaf"; ctx.setLineDash([5, 7]); ctx.stroke(); ctx.setLineDash([]); } else if (level === 4) { ctx.fillStyle = "rgba(230, 238, 194, 0.24)"; ctx.beginPath(); ctx.arc(0, 0, 55, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#d4e6bd"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke(); } else { ctx.fillStyle = isRest ? "#a9d4af" : "#e9b670"; ctx.beginPath(); ctx.ellipse(0, 16, 35, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#3e775d"; ctx.beginPath(); ctx.ellipse(-22, 0, 20, 11, -0.3, 0, Math.PI * 2); ctx.ellipse(21, -3, 24, 12, 0.3, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }

function drawCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, isWarn: boolean, lowSensory: boolean) { ctx.save(); ctx.translate(x, y); if (!lowSensory) { ctx.shadowColor = isWarn ? "rgba(228, 112, 95, 0.7)" : "rgba(247, 207, 120, 0.62)"; ctx.shadowBlur = 18; } ctx.fillStyle = isWarn ? "#c96e63" : "#ebad68"; ctx.beginPath(); ctx.moveTo(-22, 31); ctx.quadraticCurveTo(-18, -3, 0, -9); ctx.quadraticCurveTo(18, -3, 22, 31); ctx.quadraticCurveTo(0, 42, -22, 31); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = "#f5d39b"; ctx.beginPath(); ctx.arc(0, -18, 13, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#173c35"; ctx.beginPath(); ctx.arc(0, -22, 14, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#173c35"; ctx.beginPath(); ctx.arc(-5, -18, 1.5, 0, Math.PI * 2); ctx.arc(5, -18, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#f7d77a"; ctx.beginPath(); ctx.arc(25, -8, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
