/**
 * Client-safe demo-mode helpers. When NEXT_PUBLIC_DEMO_MODE=true the app
 * never calls Sarvam and never needs API keys.
 */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export type DemoReplyOption = {
  id: string;
  label: string;
  userMessage: string;
};

export type DemoTurn = {
  id: string;
  assistantMessage: string;
  replies: DemoReplyOption[];
};

/**
 * Scripted simulation only — fictional placeholders, not real customers.
 */
export const DEMO_CONVERSATION: DemoTurn[] = [
  {
    id: "greet",
    assistantMessage:
      "Hi — this is a simulated Power Assist conversation (demo mode). How can I help with your electricity issue today?",
    replies: [
      {
        id: "outage",
        label: "Report a power outage",
        userMessage: "There is no power in my area since this morning.",
      },
      {
        id: "billing",
        label: "Ask about a bill",
        userMessage: "I have a question about my electricity bill amount.",
      },
    ],
  },
  {
    id: "details",
    assistantMessage:
      "Thanks. In this demo I will only use details you choose below. Can you share a fictional consumer ID and locality for the walkthrough?",
    replies: [
      {
        id: "anna",
        label: "Demo consumer + Anna Nagar",
        userMessage:
          "My consumer number is DEMO-SC-1001 and I am in Anna Nagar, Chennai.",
      },
      {
        id: "velachery",
        label: "Demo consumer + Velachery",
        userMessage:
          "Customer ID DEMO-SC-2048. Location is Velachery near the bus depot.",
      },
      {
        id: "skip-ids",
        label: "Skip IDs for now",
        userMessage: "I do not have those details right now.",
      },
    ],
  },
  {
    id: "confirm",
    assistantMessage:
      "Got it. I can prepare a DEMO complaint summary for you to review. Nothing will be sent to TNEB in this simulation. Shall we finish?",
    replies: [
      {
        id: "finish",
        label: "Yes, prepare the demo complaint",
        userMessage: "Yes, please prepare the demo complaint for review.",
      },
    ],
  },
];
