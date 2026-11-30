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
import VoiceOrb from "./VoiceOrb";
import {
  isComplaintRegistrationSuccess,
  mockSubmitComplaintFromTranscript,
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

const VoiceAssistant = forwardRef<VoiceAssistantHandle, VoiceAssistantProps>(
  function VoiceAssistant(
    { languageLabel = "English" },
    ref,
  ) {
  const [agentState, setAgentState] = useState<AgentState>(AgentState.IDLE);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [conversationOpen, setConversationOpen] = useState(false);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [complaintRegistration, setComplaintRegistration] =
    useState<ComplaintRegistration | null>(null);

  const agentRef = useRef<ConversationAgent | null>(null);
  const sessionMessagesRef = useRef<ConversationMessage[]>([]);
  const registeringRef = useRef(false);
  const hadActiveSessionRef = useRef(false);
  const voiceLevelRef = useRef(0);

  const pushVoiceLevel = useCallback((rms: number, peak: number) => {
    const next = Math.min(1, Math.max(0, rms * 1.8 + peak * 0.35));
    // Keep the higher of mic / playback energy so the orb reacts either way.
    voiceLevelRef.current = Math.max(voiceLevelRef.current * 0.85, next);
    setVoiceLevel(voiceLevelRef.current);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      voiceLevelRef.current *= 0.88;
      setVoiceLevel(voiceLevelRef.current);
    }, 50);
    return () => window.clearInterval(id);
  }, []);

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
      setIsRegistering(false);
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

  const registerComplaintAfterCall = useCallback(async () => {
    if (registeringRef.current || complaintRegistration) return;

    const sessionMessages = sessionMessagesRef.current;
    // No transcript for this call — stay on the voice screen.
    if (sessionMessages.length === 0) {
      setIsStarting(false);
      setAgentState(AgentState.IDLE);
      return;
    }

    registeringRef.current = true;
    setIsRegistering(true);
    setErrorMessage(null);
    setIsStarting(false);
    setAgentState(AgentState.IDLE);

    try {
      const response = await mockSubmitComplaintFromTranscript(sessionMessages);
      const ok = await applyComplaintRegistrationResponse(response);
      if (!ok) {
        setIsRegistering(false);
      }
    } catch {
      setIsRegistering(false);
      setErrorMessage("Complaint registration failed. Please try again.");
    } finally {
      registeringRef.current = false;
    }
  }, [applyComplaintRegistrationResponse, complaintRegistration]);

  const endCall = useCallback(async () => {
    setIsStarting(false);
    voiceLevelRef.current = 0;
    setVoiceLevel(0);
    await cleanupAgent();
    // Keep full transcript; register from this session's messages.
    await registerComplaintAfterCall();
  }, [cleanupAgent, registerComplaintAfterCall]);

  const startCall = useCallback(async () => {
    if (
      complaintRegistration ||
      isStarting ||
      isRegistering ||
      isActiveState(agentState) ||
      agentRef.current
    ) {
      return;
    }

    setIsStarting(true);
    setErrorMessage(null);
    sessionMessagesRef.current = [];
    hadActiveSessionRef.current = true;
    // Do not clear prior transcript history — conversation stays available.
    setAgentState(AgentState.CONNECTING);

    try {
      const config = await fetchSarvamAppConfig();
      const audioInterface = new BrowserAudioInterface(SAMPLE_RATE, {
        outputLevelCallback: (level) => {
          pushVoiceLevel(level.rms, level.peak);
        },
      });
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
        audioLevelCallback: (level) => {
          pushVoiceLevel(level.rms, level.peak);
        },
        stateCallback: (newState) => {
          setAgentState(newState);
        },
        transcriptCallback: async (msg) => {
          const role: ConversationMessage["role"] =
            String(msg.role).toLowerCase() === "user" ? "user" : "agent";

          const entry: ConversationMessage = {
            id: `${Date.now()}-${sessionMessagesRef.current.length}`,
            role,
            content: msg.content,
            timestamp: new Date().toISOString(),
          };

          sessionMessagesRef.current = [...sessionMessagesRef.current, entry];
          setMessages((prev) => [...prev, entry]);
        },
        endCallback: async () => {
          agentRef.current = null;
          setIsStarting(false);
          // Transcript preserved; mock-register when the remote session ends.
          await registerComplaintAfterCall();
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
  }, [
    agentState,
    cleanupAgent,
    complaintRegistration,
    isRegistering,
    isStarting,
    pushVoiceLevel,
    registerComplaintAfterCall,
  ]);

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

  const dismissComplaintSuccess = () => {
    setComplaintRegistration(null);
    setErrorMessage(null);
    setAgentState(AgentState.IDLE);
  };

  if (experienceState === "COMPLAINT_SUCCESS" && complaintRegistration) {
    return (
      <>
        <ComplaintReceipt
          complaint={complaintRegistration}
          onViewConversation={() => setConversationOpen(true)}
          onStartNewConversation={dismissComplaintSuccess}
          onClose={dismissComplaintSuccess}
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
            <VoiceOrb state={orbState} audioLevel={voiceLevel} />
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
