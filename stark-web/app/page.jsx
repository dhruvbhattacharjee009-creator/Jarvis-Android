"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ASSISTANT_MODES, DEFAULT_ASSISTANT_MODE } from "../lib/assistant-modes";
import { authClient } from "../lib/auth/client";
import { generateLocalReply } from "../lib/ai-core/local-browser";

const STORAGE_KEY = "jarvis-sessions-v2";
const LEGACY_KEY = "jarvis-chats";
const INITIAL_MESSAGE = { role: "assistant", content: "Good to have you here. I'm JARVIS. What are we working on?" };
const SUGGESTIONS = [
  { icon: "⌘", title: "Think through an idea", prompt: "Help me think through this idea: " },
  { icon: "⌬", title: "Design a system", prompt: "Help me architect a robust system for: " },
  { icon: "⌁", title: "Learn something deeply", prompt: "Teach me this from first principles: " },
  { icon: "◈", title: "Prepare a briefing", prompt: "Prepare a concise briefing on: " }
];

function ArcCore({ active = false, compact = false }) {
  return (
    <div className={"arc-core" + (active ? " is-active" : "") + (compact ? " compact" : "")} aria-label="JARVIS core">
      <div className="arc-orbit orbit-one" />
      <div className="arc-orbit orbit-two" />
      <div className="arc-orbit orbit-three" />
      <div className="arc-center"><span>J</span></div>
      <i className="arc-node node-one" /><i className="arc-node node-two" /><i className="arc-node node-three" />
    </div>
  );
}

function formatClock(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function createSessionId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "session-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}

function normalizeSessions(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item.id === "string" && Array.isArray(item.messages))
    .slice(0, 40)
    .map((item) => ({
      id: item.id,
      title: String(item.title || "Untitled session").slice(0, 80),
      mode: Object.hasOwn(ASSISTANT_MODES, item.mode) ? item.mode : DEFAULT_ASSISTANT_MODE,
      messages: item.messages.filter((message) => message && ["user", "assistant"].includes(message.role))
        .map((message) => ({ role: message.role, content: String(message.content || "") })).slice(-100),
      updatedAt: Number(item.updatedAt) || Date.now()
    }));
}

export default function Home() {
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [mode, setMode] = useState(DEFAULT_ASSISTANT_MODE);
  const [persona, setPersona] = useState("jarvis");
  const [wakeWordMode, setWakeWordMode] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [voiceChoices, setVoiceChoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [voiceConsoleOpen, setVoiceConsoleOpen] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [clapArmed, setClapArmed] = useState(false);
  const clapStreamRef = useRef(null);
  const clapContextRef = useRef(null);
  const clapFrameRef = useRef(null);
  const clapLastAtRef = useRef(0);
  const clapNoiseRef = useRef(0.012);
  const handsFreeRef = useRef(false);
  const voiceOutputRef = useRef(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [clock, setClock] = useState(new Date());
  const [coreStatus, setCoreStatus] = useState("checking");
  const [operatorLabel, setOperatorLabel] = useState("Operator");
  const [cloudStatus, setCloudStatus] = useState("CONNECTING");
  const [providerReady, setProviderReady] = useState(false);
  const [wakeSequence, setWakeSequence] = useState(false);
  const wakeTimerRef = useRef(null);
  const feedRef = useRef(null);
  const activeIdRef = useRef("");
  const recognitionRef = useRef(null);
  const wakeRecognitionRef = useRef(null);
  const wakeRestartRef = useRef(null);
  const wakeCommandRef = useRef(false);
  const sendRef = useRef(null);
  const finalTranscriptRef = useRef("");
  const recognitionFailedRef = useRef(false);
  const inputAtRecognitionStartRef = useRef("");
  const controllerRef = useRef(null);
  const inputRef = useRef(null);

  const activeSession = sessions.find((session) => session.id === activeId);
  const modeInfo = ASSISTANT_MODES[mode] || ASSISTANT_MODES[DEFAULT_ASSISTANT_MODE];
  const visibleSessions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sessions;
    return sessions.filter((session) => session.title.toLowerCase().includes(query) ||
      session.messages.some((message) => message.content.toLowerCase().includes(query)));
  }, [sessions, search]);

  useEffect(() => {
    let cancelled = false;
    authClient.getSession().then((result) => {
      const user = result?.data?.user;
      if (user && !cancelled) setOperatorLabel(user.name || user.email || "Operator");
    }).catch(() => {});
    fetch("/api/sessions", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Cloud unavailable");
      const data = await response.json();
      const loaded = normalizeSessions(data.sessions);
      if (!cancelled) {
        if (loaded.length) {
          setSessions(loaded);
          setActiveId(loaded[0].id);
          activeIdRef.current = loaded[0].id;
          setMessages(loaded[0].messages.length ? loaded[0].messages : [INITIAL_MESSAGE]);
          setMode(loaded[0].mode);
        }
        setCloudStatus("CLOUD SYNCED");
      }
    }).catch(() => { if (!cancelled) setCloudStatus("LOCAL ONLY"); });
    if (window.matchMedia("(max-width: 700px)").matches) setSidebarOpen(false);
    try {
      const storedPersona = localStorage.getItem("jarvis-persona-v1");
      if (storedPersona === "jarvis" || storedPersona === "lily") setPersona(storedPersona);
      const stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY) || "[]";
      const loaded = normalizeSessions(JSON.parse(stored));
      setSessions(loaded);
      if (loaded.length) {
        setActiveId(loaded[0].id);
        activeIdRef.current = loaded[0].id;
        setMessages(loaded[0].messages.length ? loaded[0].messages : [INITIAL_MESSAGE]);
        setMode(loaded[0].mode);
      }
    } catch {
      setSessions([]);
    }
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions)); } catch { /* storage quota or private mode */ }
  }, [sessions]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const refreshVoices = () => setVoiceChoices(window.speechSynthesis.getVoices());
    refreshVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", refreshVoices);
  }, []);

  const checkCore = useCallback(async () => {
    setCoreStatus("checking");
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const data = await response.json();
      setCoreStatus(response.ok && data.ok ? "online" : "offline");
      setProviderReady(Boolean(data.aiReady || data.localInferenceAvailable));
    } catch {
      setCoreStatus("offline");
      setProviderReady(false);
    }
  }, []);

  useEffect(() => { checkCore(); }, [checkCore]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    const onShortcut = (event) => {
      const command = event.metaKey || event.ctrlKey;
      if (!command) {
        if (event.key === "Escape") {
          setSearchOpen(false);
          setSidebarOpen(false);
          setInspectorOpen(false);
        }
        return;
      }
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        startNewSession();
      }
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        setSearchOpen(true);
        setSearch("");
        setSidebarOpen(true);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    stopClapWake();
    controllerRef.current?.abort();
    if (wakeTimerRef.current) window.clearTimeout(wakeTimerRef.current);
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  async function persistCloudSession(id, title, nextMessages, nextMode = mode) {
    try {
      const response = await fetch("/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, title, mode: nextMode, messages: nextMessages }) });
      if (!response.ok) throw new Error("Cloud save failed");
      setCloudStatus("CLOUD SYNCED");
    } catch { setCloudStatus("LOCAL ONLY"); }
  }

  async function signOutOperator() {
    await authClient.signOut();
    window.location.replace("/sign-in");
  }

  function persistSession(id, title, nextMessages, nextMode = mode) {
    const session = { id, title: title.slice(0, 80), mode: nextMode, messages: nextMessages, updatedAt: Date.now() };
    setSessions((current) => [session, ...current.filter((item) => item.id !== id)].slice(0, 40));
  }

  function wakeJarvis() {
    if (wakeSequence) return;
    setWakeSequence(true);
    if ("speechSynthesis" in window && "SpeechSynthesisUtterance" in window) {
      window.speechSynthesis.cancel();
      const greeting = new SpeechSynthesisUtterance(persona === "lily" ? "Lily is here, Sir. What would you like to work through?" : "JARVIS systems online. At your service, Sir.");
      greeting.lang = "en-IN";
      greeting.rate = 0.94;
      window.speechSynthesis.speak(greeting);
    }
    wakeTimerRef.current = window.setTimeout(() => {
      setWakeSequence(false);
      inputRef.current?.focus();
    }, 2600);
  }

  function startNewSession() {
    controllerRef.current?.abort();
    setActiveId("");
    activeIdRef.current = "";
    setMessages([INITIAL_MESSAGE]);
    setMode(DEFAULT_ASSISTANT_MODE);
    setInput("");
    setSearch("");
    setSidebarOpen(false);
    inputRef.current?.focus();
  }

  function openSession(session) {
    if (busy) controllerRef.current?.abort();
    setActiveId(session.id);
    activeIdRef.current = session.id;
    setMessages(session.messages.length ? session.messages : [INITIAL_MESSAGE]);
    setMode(session.mode || DEFAULT_ASSISTANT_MODE);
    setSidebarOpen(false);
  }

  function changeMode(nextMode) {
    if (!Object.hasOwn(ASSISTANT_MODES, nextMode)) return;
    setMode(nextMode);
    if (activeId) {
      const title = activeSession?.title || "Untitled session";
      persistSession(activeId, title, messages, nextMode);
    }
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function speak(text, voicePersona = persona) {
    if (!voiceOutputRef.current || typeof window === "undefined" || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      if (handsFreeRef.current) wakeRestartRef.current = window.setTimeout(() => { if (handsFreeRef.current) startWakeWordListening(); }, 500);
      return;
    }
    stopSpeaking();
    const spokenText = text
      .replace(/\`{3}[\s\S]*?\`{3}/g, " Code block omitted. ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#*_~>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12000);
    if (!spokenText) {
      if (handsFreeRef.current) wakeRestartRef.current = window.setTimeout(() => { if (handsFreeRef.current) startWakeWordListening(); }, 500);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = voiceLanguage;
    utterance.rate = voicePersona === "lily" ? 1.02 : 0.94;
    utterance.pitch = voicePersona === "lily" ? 1.12 : 0.88;
    const preferredGender = voicePersona === "lily" ? /female|woman|zira|samantha|susan|karen|moira|tessa|ava|jenny|aria|libby|sonia/i : /male|man|david|mark|guy|daniel|george|james|ryan|andrew/i;
    const voice = voiceChoices.find((item) => item.voiceURI === selectedVoiceURI) ||
      voiceChoices.find((item) => preferredGender.test(item.name) && item.lang.toLowerCase().startsWith(voiceLanguage.split("-")[0].toLowerCase())) ||
      voiceChoices.find((item) => item.lang.toLowerCase() === voiceLanguage.toLowerCase()) ||
      voiceChoices.find((item) => item.lang.toLowerCase().startsWith(voiceLanguage.split("-")[0].toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => {
      setSpeaking(false);
      if (handsFreeRef.current) wakeRestartRef.current = window.setTimeout(() => { if (handsFreeRef.current) startWakeWordListening(); }, 500);
    };
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function stopWakeWordListening() {
    if (wakeRestartRef.current) window.clearTimeout(wakeRestartRef.current);
    wakeRestartRef.current = null;
    wakeRecognitionRef.current?.stop();
    wakeRecognitionRef.current = null;
    setWakeWordMode(false);
  }

  function startWakeWordListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Wake-word listening is not supported in this browser. Use the microphone button instead.");
      return;
    }
    stopWakeWordListening();
    handsFreeRef.current = true;
    setHandsFree(true);
    setVoiceOutput(true);
    voiceOutputRef.current = true;
    setVoiceError("");
    setWakeWordMode(true);

    const listen = () => {
      if (!handsFreeRef.current || wakeCommandRef.current) return;
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = voiceLanguage;
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onstart = () => setListening(true);
        recognition.onresult = (event) => {
          for (let index = event.resultIndex; index < event.results.length; index += 1) {
            if (!event.results[index].isFinal) continue;
            const heard = event.results[index][0].transcript.trim();
            const match = heard.match(/(?:hey|okay|ok)?\\s*(jarvis|lily)\\b[,:.!\\s-]*(.*)$/i);
            if (!match) continue;
            const called = match[1].toLowerCase() === "lily" ? "lily" : "jarvis";
            const command = (match[2] || "").trim();
            wakeCommandRef.current = true;
            recognition.stop();
            setPersona(called);
            try { localStorage.setItem("jarvis-persona-v1", called); } catch {}
            if (command) {
              sendRef.current?.(command, called);
            } else {
              speak(called === "lily" ? "I'm here, Sir. What would you like to discuss?" : "Yes, Sir. At your service.", called);
              wakeCommandRef.current = false;
              wakeRestartRef.current = window.setTimeout(listen, 1100);
            }
            return;
          }
        };
        recognition.onerror = (event) => {
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            handsFreeRef.current = false;
            setHandsFree(false);
            setWakeWordMode(false);
            setVoiceError("Microphone permission or browser speech service is unavailable.");
          }
        };
        recognition.onend = () => {
          setListening(false);
          if (handsFreeRef.current && !wakeCommandRef.current) {
            wakeRestartRef.current = window.setTimeout(listen, 350);
          }
        };
        wakeRecognitionRef.current = recognition;
        recognition.start();
      } catch {
        setListening(false);
        setVoiceError("Could not start wake-word listening. Check microphone permission.");
      }
    };
    listen();
  }

  function toggleVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Voice input is not supported by this browser. Use your keyboard microphone or a supported browser.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    setVoiceError("");
    setTranscriptPreview("");
    finalTranscriptRef.current = "";
    recognitionFailedRef.current = false;
    inputAtRecognitionStartRef.current = inputRef.current?.value?.trim() || "";
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = voiceLanguage;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        setListening(true);
        setVoiceError("");
      };
      recognition.onresult = (event) => {
        let interim = "";
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          if (result.isFinal) finalTranscriptRef.current += result[0].transcript + " ";
          else interim += result[0].transcript;
        }
        const finalText = finalTranscriptRef.current.trim();
        setTranscriptPreview(interim);
        const base = inputAtRecognitionStartRef.current;
        setInput([base, finalText].filter(Boolean).join(base && finalText ? " " : ""));
      };
      recognition.onend = () => {
        setListening(false);
        setTranscriptPreview("");
        const finalText = finalTranscriptRef.current.trim();
        if (finalText && handsFreeRef.current) {
          window.setTimeout(() => send(finalText), 120);
        } else if (!finalText && !recognitionFailedRef.current) {
          setVoiceError("I didn't catch that. Check microphone permission and try again.");
        }
      };
      recognition.onerror = (event) => {
        recognitionFailedRef.current = true;
        handsFreeRef.current = false;
        setHandsFree(false);
        setListening(false);
        setTranscriptPreview("");
        const messages = {
          "not-allowed": "Microphone permission was denied. Allow microphone access in your browser settings.",
          "service-not-allowed": "The browser's speech service is unavailable for this site.",
          "no-speech": "No speech detected. Try again a little closer to the microphone.",
          "audio-capture": "No microphone was detected. Check your device input settings.",
          "network": "Speech recognition needs a network connection in this browser."
        };
        setVoiceError(messages[event.error] || ("Voice input stopped: " + event.error + "."));
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch (error) {
      setListening(false);
      setVoiceError(error.message || "The microphone could not be started. Check browser permission and try again.");
    }
  }

  async function send(value = input, personaOverride = null) {
    const prompt = value.trim();
    if (!prompt || busy) return;
    const id = activeId || createSessionId();
    const title = activeSession?.title || prompt.replace(/\s+/g, " ").slice(0, 48);
    const history = messages.filter((message) => ["user", "assistant"].includes(message.role)).slice(-10);
    const userMessage = { role: "user", content: prompt };
    const assistantMessage = { role: "assistant", content: "" };
    const next = [...messages, userMessage, assistantMessage];
    setActiveId(id);
    activeIdRef.current = id;
    setMessages(next);
    setInput("");
    setBusy(true);
    setSidebarOpen(false);
    const controller = new AbortController();
    controllerRef.current = controller;
    let answer = "";

    const saveAnswer = (content) => {
      const updated = [...next.slice(0, -1), { role: "assistant", content }];
      if (activeIdRef.current === id) setMessages(updated);
      persistSession(id, title, updated, mode);
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt, history, mode, persona: personaOverride || persona }),
        signal: controller.signal
      });
      if (response.status === 503) {
        const unavailable = await response.json().catch(() => ({}));
        if (unavailable.code === "LOCAL_INFERENCE_AVAILABLE") {
          const localReply = await generateLocalReply({
            prompt,
            history,
            persona: personaOverride || persona,
            mode: modeInfo,
            onProgress: (status) => setCloudStatus(status)
          });
          answer = localReply;
          saveAnswer(answer);
          setCloudStatus("LOCAL AI");
          speak(answer, personaOverride || persona);
          return;
        }
        throw new Error(unavailable.error || "The AI provider is unavailable.");
      }
      if (!response.ok) throw new Error("Request failed (" + response.status + ").");
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("text/event-stream")) {
        const data = await response.json();
        answer = data.reply || data.error || "I couldn't complete that request.";
        saveAnswer(answer);
      } else {
        if (!response.body) throw new Error("Streaming is unavailable in this browser.");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";
          for (const raw of events) {
            const line = raw.split("\n").find((part) => part.startsWith("data:"));
            if (!line) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const data = JSON.parse(payload);
              if (data.error) answer += (answer ? "\n\n" : "") + data.error;
              if (typeof data.token === "string") answer += data.token;
              saveAnswer(answer);
            } catch { /* Ignore malformed provider events. */ }
          }
        }
        if (!answer) answer = "The provider returned an empty response.";
        saveAnswer(answer);
      }
      speak(answer, personaOverride || persona);
    } catch (error) {
      if (error.name === "AbortError") {
        const stopped = answer ? answer + "\n\n_Response stopped._" : "Response stopped.";
        saveAnswer(stopped);
      } else {
        const failure = error.message || "I couldn't reach the assistant service. Please try again.";
        answer = failure;
        saveAnswer(failure);
        speak(failure, personaOverride || persona);
      }
    } finally {
      if (answer) await persistCloudSession(id, title, [...next.slice(0, -1), { role: "assistant", content: answer }], mode);
      setBusy(false);
      controllerRef.current = null;
      if (wakeWordMode && handsFreeRef.current && !voiceOutputRef.current) {
        wakeCommandRef.current = false;
        wakeRestartRef.current = window.setTimeout(startWakeWordListening, 500);
      }
    }
  }

  sendRef.current = send;

  function stopResponse() {
    controllerRef.current?.abort();
  }


  function stopClapWake() {
    if (clapFrameRef.current) window.cancelAnimationFrame(clapFrameRef.current);
    clapFrameRef.current = null;
    clapStreamRef.current?.getTracks().forEach((track) => track.stop());
    clapStreamRef.current = null;
    if (clapContextRef.current) {
      clapContextRef.current.close().catch(() => {});
      clapContextRef.current = null;
    }
    setClapArmed(false);
  }

  async function startClapWake() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError("Clap wake needs microphone access in a secure, supported browser.");
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setVoiceError("This browser does not support the audio analyser needed for clap wake.");
      return;
    }
    try {
      setVoiceError("");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      clapStreamRef.current = stream;
      const context = new AudioContextClass();
      clapContextRef.current = context;
      await context.resume();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      let calibrationFrames = 0;
      let previousPeakAt = 0;
      let lastDetectedAt = 0;
      clapNoiseRef.current = 0.012;
      setClapArmed(true);

      const detect = () => {
        if (!clapStreamRef.current || clapContextRef.current !== context) return;
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i += 1) {
          const value = (samples[i] - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / samples.length);
        if (calibrationFrames < 45) {
          clapNoiseRef.current = clapNoiseRef.current * 0.88 + rms * 0.12;
          calibrationFrames += 1;
        } else {
          const threshold = Math.max(0.115, clapNoiseRef.current * 4.2);
          const now = performance.now();
          if (rms > threshold && now - lastDetectedAt > 170) {
            lastDetectedAt = now;
            if (previousPeakAt && now - previousPeakAt >= 180 && now - previousPeakAt <= 850) {
              stopClapWake();
              setVoiceError("Double clap detected. Activating JARVIS voice console.");
              window.setTimeout(() => startVoiceSession(), 320);
              return;
            }
            previousPeakAt = now;
          } else if (rms < clapNoiseRef.current * 2.2) {
            clapNoiseRef.current = clapNoiseRef.current * 0.985 + rms * 0.015;
          }
        }
        clapFrameRef.current = window.requestAnimationFrame(detect);
      };
      clapFrameRef.current = window.requestAnimationFrame(detect);
    } catch (error) {
      stopClapWake();
      setVoiceError(error.name === "NotAllowedError"
        ? "Microphone permission was denied. Allow access to enable clap wake."
        : "Clap wake could not start. Check microphone access and try again.");
    }
  }

  function toggleClapWake() {
    if (clapArmed) {
      stopClapWake();
      setVoiceError("Clap wake disabled. The microphone is released.");
    } else {
      startClapWake();
    }
  }

  function startVoiceSession() {
    if (clapStreamRef.current) stopClapWake();
    setVoiceConsoleOpen(true);
    handsFreeRef.current = true;
    voiceOutputRef.current = true;
    setHandsFree(true);
    setVoiceOutput(true);
    setVoiceError("");
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    toggleVoiceInput();
  }

  function endVoiceSession() {
    stopClapWake();
    handsFreeRef.current = false;
    setHandsFree(false);
    setVoiceConsoleOpen(false);
    recognitionRef.current?.stop();
    setListening(false);
    stopSpeaking();
    if (busy) controllerRef.current?.abort();
  }

  const isWelcome = messages.length === 1 && !activeId;
  const greeting = clock.getHours() < 12 ? "Good morning" : clock.getHours() < 18 ? "Good afternoon" : "Good evening";

  return (
    <main className="jarvis-shell">
      {voiceConsoleOpen && <section className="voice-console" role="dialog" aria-modal="true" aria-label={persona === "lily" ? "Lily voice console" : "JARVIS voice console"}>
        <div className="voice-console-top"><div><span className="voice-console-kicker">STARK SYSTEMS · AUDIO INTERFACE</span><h2>{persona === "lily" ? "LILY" : "JARVIS"} <em>Voice Console</em></h2></div><button className="voice-console-close" onClick={endVoiceSession} aria-label="Close voice console">×</button></div>
        <div className={"voice-console-reactor" + (listening ? " listening" : busy ? " processing" : speaking ? " speaking" : "")}><div className="voice-reactor-grid" /><div className="voice-reactor-halo" /><ArcCore active={listening || busy || speaking} /><div className="voice-console-bars"><i/><i/><i/><i/><i/><i/><i/></div></div>
        <div className="voice-console-state" aria-live="polite">{listening ? "LISTENING" : busy ? "PROCESSING" : speaking ? "SPEAKING" : "STANDBY"}</div>
        <p className="voice-console-description">{listening ? (transcriptPreview || "I'm listening. Speak naturally.") : busy ? "Working through your request. You can interrupt at any time." : speaking ? "JARVIS is responding. Interrupt whenever you need." : voiceError || "Say “Jarvis” or “Lily” followed by your request. Keep this session open while using wake words."}</p>
        <div className="voice-console-controls">
          {handsFree ? <button className="voice-console-secondary" onClick={() => { handsFreeRef.current = false; setHandsFree(false); stopWakeWordListening(); recognitionRef.current?.stop(); setListening(false); }}>PAUSE WAKE WORDS</button> : <button className="voice-console-primary" onClick={startWakeWordListening}><span>⌁</span> ACTIVATE “JARVIS” / “LILY”</button>}
          {(speaking || busy) && <button className="voice-console-secondary" onClick={() => { stopSpeaking(); stopResponse(); handsFreeRef.current = false; setHandsFree(false); }}>INTERRUPT</button>}
          <button className="voice-console-end" onClick={endVoiceSession}>END SESSION</button>
        </div>
        <div className="voice-console-footer"><span><i className={handsFree ? "voice-live-dot" : ""}/>{handsFree ? "WAKE WORDS ACTIVE · SAY JARVIS OR LILY" : "VOICE STANDBY"}</span><span>{voiceLanguage.toUpperCase()} · {voiceOutput ? "AUDIO ENABLED" : "AUDIO MUTED"}</span></div>
        <p className="voice-console-note">Microphone access is active only during this user-started session. Browser speech services and device support may vary.</p>
      </section>}
      {sidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={"command-rail" + (sidebarOpen ? " rail-open" : "")}>
        <div className="brand-lockup">
          <ArcCore compact />
          <div><div className="brand-name">J.A.R.V.I.S.</div><div className="brand-subtitle">PERSONAL INTELLIGENCE</div></div>
          <button className="rail-close icon-button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">×</button>
        </div>

        <button className="new-session-button" onClick={startNewSession}><span>＋</span> New session <kbd>⌘ N</kbd></button>

        <div className="rail-section-label">COMMAND</div>
        <button className="rail-action selected" onClick={() => setSidebarOpen(false)}><span className="rail-icon">⌘</span><span>Conversations</span><i className="rail-indicator" /></button>
        <button className="rail-action" onClick={() => { setSearchOpen(true); setSearch(""); }}><span className="rail-icon">⌕</span><span>Find a session</span><kbd>⌘ F</kbd></button>
        <a className="rail-action" href="/memory" style={{ textDecoration: "none" }}><span className="rail-icon">◈</span><span>Memory vault</span></a>
        <a className="rail-action" href="/actions" style={{ textDecoration: "none" }}><span className="rail-icon">⛨</span><span>Action control</span></a>
        <a className="rail-action" href="/collaborate" style={{ textDecoration: "none" }}><span className="rail-icon">⇄</span><span>Dual-agent lab</span></a>
        <a className="rail-action" href="/integrations" style={{ textDecoration: "none" }}><span className="rail-icon">⌘</span><span>Integration hub</span></a>

        <div className="rail-section-label recent-heading"><span>RECENT SESSIONS</span><span>{sessions.length.toString().padStart(2, "0")}</span></div>
        {searchOpen && <div className="session-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sessions…" autoFocus /><button onClick={() => { setSearchOpen(false); setSearch(""); }} aria-label="Close search">×</button></div>}
        <div className="session-list">
          {visibleSessions.length ? visibleSessions.map((session) => (
            <button key={session.id} className={"session-item" + (activeId === session.id ? " active" : "")} onClick={() => openSession(session)}>
              <span className="session-dot" /><span className="session-title">{session.title}</span>
            </button>
          )) : <div className="empty-sessions">{search ? "No matching sessions." : "Your sessions will appear here."}</div>}
        </div>

        <div className="rail-footer">
          <div className="operator-avatar">O</div>
          <div className="operator-copy"><strong>{operatorLabel}</strong><span>{cloudStatus}</span></div>
          <button className="footer-lock" onClick={signOutOperator} title="Sign out of JARVIS" aria-label="Sign out">↗</button>
        </div>
      </aside>

      <section className="operations-area">
        <header className="system-bar">
          <div className="system-bar-left">
            <button className="icon-button menu-trigger" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">☰</button>
            <span className="system-path">STARK SYSTEMS <b>/</b> {persona === "lily" ? "LILY ADVISOR" : "JARVIS CORE"}</span>
            <span className="system-divider" />
            <span className="system-state"><i className={coreStatus === "online" ? "online" : coreStatus === "offline" ? "offline" : "checking"} />{coreStatus === "online" ? "CORE ONLINE" : coreStatus === "offline" ? "CORE OFFLINE" : "INITIALISING"}</span>
          </div>
          <div className="system-bar-right">
            <span className="clock-readout">{formatClock(clock)}</span>
            <button className={"voice-output-toggle" + (voiceOutput ? " enabled" : "")} onClick={() => { const next = !voiceOutput; voiceOutputRef.current = next; setVoiceOutput(next); if (!next) stopSpeaking(); }} title="Toggle spoken responses" aria-pressed={voiceOutput}><span>◖</span> VOICE {voiceOutput ? "ON" : "OFF"}</button>
            <button className={"clap-wake-trigger" + (clapArmed ? " armed" : "")} onClick={toggleClapWake} aria-pressed={clapArmed} title="Enable double-clap activation"><span>⌁</span> {clapArmed ? "CLAP WAKE ON" : "CLAP WAKE"}</button>
            <button className={"voice-console-trigger" + (voiceConsoleOpen ? " active" : "")} onClick={startVoiceSession} title="Open JARVIS voice console"><span>◉</span> VOICE CONSOLE</button>
            <button className={"icon-button inspector-trigger" + (inspectorOpen ? " pressed" : "")} onClick={() => setInspectorOpen((value) => !value)} aria-label="Toggle system inspector">☷</button>
          </div>
        </header>

        <div className="workspace-grid">
          <section className="core-workspace">
            <div className="workspace-heading">
              <div><div className="section-kicker">PERSONAL INTELLIGENCE SYSTEM <span>·</span> SESSION {activeId ? "ACTIVE" : "STANDBY"}</div>
                <h1>{isWelcome ? "At your service." : activeSession?.title || "Active session"}</h1>
                <p>{isWelcome ? "A considered response. A clear next move. Let's get to work." : "JARVIS is following this conversation and its selected operating profile."}</p>
              </div>
              <div className="mode-control"><label>VOICE INVOCATION</label><span className="voice-language-label">SAY “JARVIS” OR “LILY”</span><label htmlFor="jarvis-mode">OPERATING MODE</label><select id="jarvis-mode" value={mode} onChange={(event) => changeMode(event.target.value)}>{Object.entries(ASSISTANT_MODES).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></div>
            </div>

            {isWelcome ? (
              <div className="welcome-deck">
                <div className={"core-stage" + (wakeSequence ? " waking" : "")}><div className="stage-grid" /><div className="stage-glow" /><div className="wake-scan" /><ArcCore active /><div className="wake-readout">{wakeSequence ? "INITIALISING CORE · ESTABLISHING LINK" : "CORE STANDBY · AWAITING OPERATOR"}</div></div>
                <div className="welcome-copy"><div className="welcome-greeting">{greeting}, Operator.</div><h2>{wakeSequence ? <>Systems<br /><em>online.</em></> : <>Intelligence,<br /><em>at your command.</em></>}</h2><p>{wakeSequence ? "Core initialisation complete. Establishing your workspace." : "A focused workspace for thinking, building, researching and making better decisions."}</p><button className="wake-button" onClick={wakeJarvis} disabled={wakeSequence}><span className="wake-button-icon">⏻</span>{wakeSequence ? "INITIALISING JARVIS" : "WAKE JARVIS"}<span className="wake-button-arrow">↗</span></button></div>
                <div className="suggestion-deck">{SUGGESTIONS.map((item) => <button className="mission-card" key={item.title} onClick={() => { setInput(item.prompt); inputRef.current?.focus(); }}><span className="mission-icon">{item.icon}</span><span className="mission-title">{item.title}</span><span className="mission-arrow">↗</span></button>)}</div>
              </div>
            ) : (
              <div className="conversation-feed" ref={feedRef}>
                <div className="conversation-meta"><span>{modeInfo.shortLabel} PROFILE</span><span>{messages.filter((item) => item.role === "user").length} USER INPUTS</span></div>
                {messages.map((message, index) => (
                  <article className={"transcript-row " + message.role} key={index}>
                    {message.role === "assistant" ? <div className="transcript-mark"><ArcCore compact /></div> : <div className="user-mark">O</div>}
                    <div className="transcript-body"><div className="transcript-label">{message.role === "assistant" ? (persona === "lily" ? "LILY · PERSONAL ADVISOR" : "J.A.R.V.I.S. · CORE") : "SIR"}</div>
                      <div className="transcript-text">{message.role === "assistant" ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown> : message.content}</div>
                    </div>
                  </article>
                ))}
                {busy && <div className="stream-indicator"><i /><span>JARVIS IS PROCESSING</span><div className="stream-bars"><b /><b /><b /><b /><b /></div></div>}
              </div>
            )}

            <div className="command-composer-wrap">
              <form className="command-composer" onSubmit={(event) => { event.preventDefault(); send(); }}>
                <div className="composer-topline"><span className="composer-mode-dot" /><span>{modeInfo.label.toUpperCase()} CHANNEL</span><span className="composer-secure">{cloudStatus}</span><label className="voice-language-label" htmlFor="voice-language">INPUT</label><select id="voice-language" className="voice-language" value={voiceLanguage} onChange={(event) => setVoiceLanguage(event.target.value)} aria-label="Voice language"><option value="en-IN">EN-IN</option><option value="en-US">EN-US</option><option value="hi-IN">HI-IN</option></select>{voiceChoices.length > 0 && <select className="voice-language voice-choice" value={selectedVoiceURI} onChange={(event) => setSelectedVoiceURI(event.target.value)} aria-label="Spoken voice"><option value="">AUTO VOICE</option>{voiceChoices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>)}</select>}</div>
                <textarea ref={inputRef} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} placeholder="Give JARVIS an objective…" rows={2} />
                <div className="composer-controls"><div className="composer-hint"><kbd>↵</kbd> send <span>·</span> <kbd>⇧ ↵</kbd> new line</div>
                  <div className="composer-actions">{speaking && <button type="button" className="stop-control audio-stop" onClick={stopSpeaking}><span>■</span> Audio</button>}<button type="button" className={"mic-control" + (listening ? " recording" : "")} onClick={toggleVoiceInput} title={listening ? "Stop voice input" : "Start voice input"} aria-label={listening ? "Stop voice input" : "Start voice input"} aria-pressed={listening}>⌁</button>
                    {busy ? <button type="button" className="stop-control" onClick={stopResponse}><span>■</span> Stop</button> : <button type="submit" className="execute-control" disabled={!input.trim()}><span>Execute</span><b>↗</b></button>}
                  </div>
                </div>
              </form>
              <div className="voice-feedback" aria-live="polite">{listening ? <><i className="listening-pulse" /> Listening in {voiceLanguage}… speak now</> : speaking ? "JARVIS is speaking…" : transcriptPreview ? "Recognising: " + transcriptPreview : voiceError ? voiceError : voiceOutput ? "Spoken replies enabled" : "Voice ready · activate microphone to speak"}</div><div className="composer-footnote">JARVIS CORE <span>·</span> {providerReady ? "AI ENGINE AVAILABLE" : "AI ENGINE UNAVAILABLE"} <span>·</span> VERIFY CRITICAL OUTPUTS</div>
            </div>
          </section>

          {inspectorOpen && <aside className="system-inspector">
            <div className="inspector-header"><span>SYSTEM INSPECTOR</span><button className="icon-button inspector-close" onClick={() => setInspectorOpen(false)} aria-label="Close system inspector">×</button></div>
            <div className="inspector-core"><ArcCore compact active={coreStatus === "online"} /><div><strong>JARVIS CORE</strong><span>{coreStatus === "online" ? "Operational" : coreStatus === "offline" ? "Connection unavailable" : "Checking services"}</span></div></div>
            <div className="inspector-rule" />
            <div className="inspector-block"><div className="inspector-label">ACTIVE PROFILE</div><div className="profile-name">{modeInfo.label}</div><p>{modeInfo.description}</p></div>
            <div className="inspector-block"><div className="inspector-label">SYSTEM MODULES</div>
              <div className="module-row"><span><i className={coreStatus === "online" ? "module-live" : "module-muted"} />Application API</span><b>{coreStatus === "online" ? "ONLINE" : coreStatus === "offline" ? "OFFLINE" : "CHECKING"}</b></div>
              <div className="module-row"><span><i className={providerReady ? "module-live" : "module-muted"} />Inference engine</span><b>{providerReady ? "AVAILABLE" : "UNAVAILABLE"}</b></div>
              <div className="module-row"><span><i className="module-live" />Session memory</span><b>CLOUD + LOCAL</b></div>
              <div className="module-row"><span><i className="module-muted" />External tools</span><b>NOT CONNECTED</b></div>
            </div>
            <div className="inspector-block session-context"><div className="inspector-label">SESSION CONTEXT</div><div className="context-pair"><span>Current thread</span><b>{activeId ? "Active" : "New"}</b></div><div className="context-pair"><span>Messages</span><b>{messages.filter((item) => item.role === "user").length}</b></div><div className="context-pair"><span>Voice output</span><b>{voiceOutput ? "Enabled" : "Disabled"}</b></div></div>
            <div className="inspector-bottom"><button onClick={checkCore}><span>↻</span> Run system check</button><p>Conversations sync to your private Neon account. Provider credentials stay server-side.</p></div>
          </aside>}
        </div>
      </section>
    </main>
  );
}
