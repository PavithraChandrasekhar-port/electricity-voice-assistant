"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ConversationAgent,
  BrowserAudioInterface,
  InteractionType,
  AgentState,
} from "sarvam-conv-ai-sdk/browser";
import ComplaintReceipt from "./ComplaintReceipt";
import ConversationPanel, {
  type ConversationMessage,
} from "./ConversationPanel";
import {
  isComplaintRegistrationSuccess,
  type ComplaintRegistration,
  type ComplaintRegistrationResponse,
} from "../lib/complaint";

type SarvamAppConfig = {
  org_id: string;
  workspace_id: string;
  app_id: string;
};

type OrbVisualState = "idle" | "connecting" | "listening" | "speaking" | "error";

/**
 * App experience states. Voice connection states stay on AgentState;
 * COMPLAINT_SUCCESS is a separate screen state after backend confirmation.
 */
type ExperienceState =
  | "IDLE"
  | "CONNECTING"
  | "LISTENING"
  | "SPEAKING"
  | "COMPLAINT_SUCCESS";

type VoiceAssistantProps = {
  languageLabel?: string;
};

export type VoiceAssistantHandle = {
  /**
   * Apply a confirmed complaint registration response from the backend.
   * Opens the receipt only when `success: true` with a valid payload.
   */
  confirmComplaintRegistration: (
    response: ComplaintRegistrationResponse,
  ) => Promise<boolean>;
};

const SAMPLE_RATE = 16000;

const STATE_LABELS: Record<AgentState, string> = {
  [AgentState.IDLE]: "Ready to listen",
  [AgentState.CONNECTING]: "Connecting",
  [AgentState.CONNECTED]: "Connected",
  [AgentState.LISTENING]: "Listening",
  [AgentState.SPEAKING]: "Speaking",
  [AgentState.ERROR]: "Something went wrong",
};

function isActiveState(state: AgentState): boolean {
  return (
    state === AgentState.CONNECTING ||
    state === AgentState.CONNECTED ||
    state === AgentState.LISTENING ||
    state === AgentState.SPEAKING
  );
}

function toOrbState(state: AgentState, isStarting: boolean): OrbVisualState {
  if (state === AgentState.ERROR) return "error";
  if (state === AgentState.SPEAKING) return "speaking";
  if (state === AgentState.LISTENING) return "listening";
  if (
    isStarting ||
    state === AgentState.CONNECTING ||
    state === AgentState.CONNECTED
  ) {
    return "connecting";
  }
  return "idle";
}

function toExperienceState(
  agentState: AgentState,
  isStarting: boolean,
  complaint: ComplaintRegistration | null,
): ExperienceState {
  if (complaint) return "COMPLAINT_SUCCESS";
  if (agentState === AgentState.SPEAKING) return "SPEAKING";
  if (agentState === AgentState.LISTENING) return "LISTENING";
  if (
    isStarting ||
    agentState === AgentState.CONNECTING ||
    agentState === AgentState.CONNECTED
  ) {
    return "CONNECTING";
  }
  return "IDLE";
}

function describeStartError(err: unknown): string {
  if (err && typeof err === "object" && "name" in err) {
    switch ((err as { name: string }).name) {
      case "NotAllowedError":
        return "Microphone permission denied. Allow mic access in the browser and try again.";
      case "NotFoundError":
        return "No microphone found. Connect a mic and try again.";
      case "NotReadableError":
        return "Microphone is already in use by another app. Close it and try again.";
    }
  }

  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }

  return "Could not start the voice session. Please try again.";
}

async function fetchSarvamAppConfig(): Promise<SarvamAppConfig> {
  const response = await fetch("/api/config");

  if (!response.ok) {
    throw new Error(
      "Voice assistant configuration is unavailable. Check the server setup and try again.",
    );
  }

  const data = (await response.json()) as Partial<SarvamAppConfig>;

  if (!data.org_id || !data.workspace_id || !data.app_id) {
    throw new Error(
      "Voice assistant configuration is incomplete. Missing org, workspace, or app id.",
    );
  }

  return {
    org_id: data.org_id,
    workspace_id: data.workspace_id,
    app_id: data.app_id,
  };
}

type Particle = {
  theta: number;
  phi: number;
  radius: number;
  speed: number;
  size: number;
};

function VoiceOrb({ state }: { state: OrbVisualState }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const frameRef = useRef<number>(0);
  const timeRef = useRef(0);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 420;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = 1400;
    particlesRef.current = Array.from({ length: count }, () => ({
      theta: Math.random() * Math.PI * 2,
      phi: Math.acos(2 * Math.random() - 1),
      radius: 0.72 + Math.random() * 0.28,
      speed: 0.2 + Math.random() * 0.8,
      size: 0.7 + Math.random() * 1.6,
    }));

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const draw = () => {
      const visual = stateRef.current;
      const speed =
        visual === "speaking"
          ? 1.8
          : visual === "listening"
            ? 1.25
            : visual === "connecting"
              ? 1.1
              : visual === "error"
                ? 0.9
                : 0.35;

      if (!reduceMotion) {
        timeRef.current += 0.008 * speed;
      }

      const t = timeRef.current;
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.34;

      ctx.clearRect(0, 0, size, size);

      const glow =
        visual === "speaking"
          ? 0.28
          : visual === "listening"
            ? 0.22
            : visual === "connecting"
              ? 0.18
              : visual === "error"
                ? 0.2
                : 0.12;

      const glowColor =
        visual === "error"
          ? `rgba(248, 113, 113, ${glow})`
          : `rgba(56, 189, 248, ${glow})`;

      const gradient = ctx.createRadialGradient(cx, cy, 10, cx, cy, baseR * 1.6);
      gradient.addColorStop(0, glowColor);
      gradient.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.55, 0, Math.PI * 2);
      ctx.fill();

      const gather =
        visual === "connecting" ? 0.55 + Math.sin(t * 3) * 0.08 : 1;
      const pulse =
        visual === "listening" || visual === "speaking"
          ? 1 + Math.sin(t * (visual === "speaking" ? 6 : 4)) * 0.045
          : 1 + Math.sin(t * 1.4) * 0.015;

      for (const p of particlesRef.current) {
        const swirl = t * p.speed * (visual === "speaking" ? 1.4 : 1);
        const theta = p.theta + swirl * 0.35;
        const phi =
          p.phi +
          Math.sin(swirl + p.theta) *
            (visual === "listening" || visual === "speaking" ? 0.12 : 0.05);

        const r = baseR * p.radius * gather * pulse;
        const x = cx + r * Math.sin(phi) * Math.cos(theta);
        const y = cy + r * Math.sin(phi) * Math.sin(theta);
        const z = Math.cos(phi);
        const depth = (z + 1) / 2;
        const alpha = 0.15 + depth * 0.85;

        let color: string;
        if (visual === "error") {
          const hot = Math.floor(160 + depth * 80);
          color = `rgba(${hot}, ${90 + depth * 40}, ${90 + depth * 30}, ${alpha})`;
        } else if (visual === "speaking") {
          color = `rgba(${120 + depth * 110}, ${210 + depth * 40}, 255, ${alpha})`;
        } else {
          color = `rgba(${40 + depth * 100}, ${160 + depth * 70}, ${220 + depth * 35}, ${alpha})`;
        }

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, p.size * (0.55 + depth * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }

      frameRef.current = requestAnimationFrame(draw);
    };

    frameRef.current = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-[min(68vw,280px)] w-[min(68vw,280px)] sm:h-[320px] sm:w-[320px] md:h-[360px] md:w-[360px]"
      role="img"
      aria-label={`Voice assistant orb, ${state}`}
    />
  );
}

const VoiceAssistant = forwardRef<VoiceAssistantHandle, VoiceAssistantProps>(
  function VoiceAssistant(
    { languageLabel = "English" },
    ref,
  ) {
  const [agentState, setAgentState] = useState<AgentState>(AgentState.IDLE);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [conversationOpen, setConversationOpen] = useState(false);
  const [complaintRegistration, setComplaintRegistration] =
    useState<ComplaintRegistration | null>(null);

  const agentRef = useRef<ConversationAgent | null>(null);

  const cleanupAgent = useCallback(async () => {
    const agent = agentRef.current;
    agentRef.current = null;
    if (!agent) return;

    try {
      await agent.stop();
    } catch {
      // Best-effort cleanup on unmount / end-call.
    }
  }, []);

  useEffect(() => {
    return () => {
      void cleanupAgent();
    };
  }, [cleanupAgent]);

  /**
   * Apply a backend complaint registration response.
   * Success UI opens only when the response is a confirmed success payload.
   * Ready for the future complaint API — not connected yet.
   */
  const applyComplaintRegistrationResponse = useCallback(
    async (response: ComplaintRegistrationResponse) => {
      if (!isComplaintRegistrationSuccess(response)) {
        setErrorMessage(
          response.success === false
            ? response.error ||
                "Complaint registration failed. Please try again."
            : "Complaint registration failed. Please try again.",
        );
        return false;
      }

      await cleanupAgent();
      setIsStarting(false);
      setAgentState(AgentState.IDLE);
      setErrorMessage(null);
      setComplaintRegistration(response.complaint);
      return true;
    },
    [cleanupAgent],
  );

  useImperativeHandle(
    ref,
    () => ({
      confirmComplaintRegistration: applyComplaintRegistrationResponse,
    }),
    [applyComplaintRegistrationResponse],
  );

  const endCall = useCallback(async () => {
    setIsStarting(false);
    await cleanupAgent();
    setAgentState(AgentState.IDLE);
    // Intentionally keep transcript messages after the call ends.
  }, [cleanupAgent]);

  const startCall = useCallback(async () => {
    if (
      complaintRegistration ||
      isStarting ||
      isActiveState(agentState) ||
      agentRef.current
    ) {
      return;
    }

    setIsStarting(true);
    setErrorMessage(null);
    // Do not clear transcript — conversation stays available across sessions.
    setAgentState(AgentState.CONNECTING);

    try {
      const config = await fetchSarvamAppConfig();
      const audioInterface = new BrowserAudioInterface(SAMPLE_RATE);
      const sessionId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `anon-${Date.now()}`;

      const agent = new ConversationAgent({
        apiKey: "",
        baseUrl: "/api/sarvam/",
        config: {
          org_id: config.org_id,
          workspace_id: config.workspace_id,
          app_id: config.app_id,
          user_identifier: sessionId,
          user_identifier_type: "custom",
          interaction_type: InteractionType.CALL,
          input_sample_rate: SAMPLE_RATE,
          output_sample_rate: SAMPLE_RATE,
        },
        audioInterface,
        stateCallback: (newState) => {
          setAgentState(newState);
        },
        transcriptCallback: async (msg) => {
          const role: ConversationMessage["role"] =
            String(msg.role).toLowerCase() === "user" ? "user" : "agent";

          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${prev.length}`,
              role,
              content: msg.content,
              timestamp: new Date().toISOString(),
            },
          ]);
        },
        endCallback: async () => {
          agentRef.current = null;
          setIsStarting(false);
          setAgentState(AgentState.IDLE);
          // Transcript messages are preserved after disconnect.
        },
      });

      agentRef.current = agent;
      await agent.start();

      const connected = await agent.waitForConnect(10);
      if (!connected) {
        throw new Error(
          "Connection timed out. Check your network and try again.",
        );
      }
    } catch (err) {
      await cleanupAgent();
      setAgentState(AgentState.ERROR);
      setErrorMessage(describeStartError(err));
    } finally {
      setIsStarting(false);
    }
  }, [agentState, cleanupAgent, complaintRegistration, isStarting]);

  const busy = isStarting || isActiveState(agentState);
  const orbState = toOrbState(agentState, isStarting);
  const experienceState = toExperienceState(
    agentState,
    isStarting,
    complaintRegistration,
  );

  const statusLabel =
    agentState === AgentState.IDLE && !errorMessage
      ? "Ready to listen"
      : errorMessage
        ? STATE_LABELS[AgentState.ERROR]
        : STATE_LABELS[agentState];

  const helperCopy = busy
    ? agentState === AgentState.SPEAKING
      ? "Assistant is speaking"
      : agentState === AgentState.LISTENING
        ? "Listening to you"
        : "Setting up your call"
    : agentState === AgentState.ERROR
      ? "Tap the mic to try again"
      : "Tap the microphone to get started";

  if (experienceState === "COMPLAINT_SUCCESS" && complaintRegistration) {
    return (
      <>
        <ComplaintReceipt
          complaint={complaintRegistration}
          onViewConversation={() => setConversationOpen(true)}
          onBackToAssistant={() => {
            setComplaintRegistration(null);
            setErrorMessage(null);
            setAgentState(AgentState.IDLE);
          }}
        />
        <ConversationPanel
          open={conversationOpen}
          onClose={() => setConversationOpen(false)}
          messages={messages}
          languageLabel={languageLabel}
        />
      </>
    );
  }

  return (
    <div className="flex w-full flex-col items-center">
      <div className="relative flex flex-col items-center">
        <div
          className="orb-halo pointer-events-none absolute inset-[-18%] rounded-full"
          data-state={orbState}
          aria-hidden="true"
        />

        <div className="orb-shell relative" data-state={orbState}>
          <button
            type="button"
            onClick={() => {
              if (busy) return;
              void startCall();
            }}
            disabled={busy}
            className="group relative rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 disabled:cursor-default"
            aria-label={
              busy
                ? `Voice assistant ${statusLabel.toLowerCase()}`
                : "Speak to your assistant"
            }
          >
            <span className="pointer-events-none absolute inset-[8%] rounded-full border border-cyan-400/15 shadow-[0_0_60px_rgba(34,211,238,0.18)]" />
            <VoiceOrb state={orbState} />
          </button>
        </div>
      </div>

      <div
        className="glass-chip mt-5 rounded-full px-4 py-1.5 text-sm text-cyan-100/90"
        aria-live="polite"
      >
        {statusLabel}
      </div>

      <div className="mt-8 flex flex-col items-center gap-3 text-center">
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Speak to your assistant
        </h2>
        <p className="text-sm text-slate-400 sm:text-base">{helperCopy}</p>

        <div className="mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void startCall()}
            disabled={busy}
            className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-cyan-400 to-blue-600 text-slate-950 shadow-[0_10px_40px_rgba(34,211,238,0.35)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Start voice assistant"
          >
            <MicIcon />
          </button>

          {busy || agentState === AgentState.ERROR ? (
            <button
              type="button"
              onClick={() => void endCall()}
              className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-100 backdrop-blur transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-300"
              aria-label="End call"
            >
              <EndCallIcon />
            </button>
          ) : null}
        </div>
      </div>

      {errorMessage ? (
        <p
          className="mt-5 max-w-md text-center text-sm leading-6 text-rose-300"
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => setConversationOpen(true)}
        className="glass-panel mt-8 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-900/70"
      >
        <TranscriptIcon />
        View conversation
        {messages.length > 0 ? (
          <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 text-xs text-cyan-100">
            {messages.length}
          </span>
        ) : null}
      </button>

      <p className="mt-10 text-center text-sm text-slate-500">
        Available in Tamil · English · Hindi
      </p>

      <ConversationPanel
        open={conversationOpen}
        onClose={() => setConversationOpen(false)}
        messages={messages}
        languageLabel={languageLabel}
      />
    </div>
  );
},
);

export default VoiceAssistant;

function MicIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 11a7 7 0 0 1-14 0M12 18v3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function EndCallIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 6l12 12M18 6 6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TranscriptIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 7h10M7 12h10M7 17h6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
