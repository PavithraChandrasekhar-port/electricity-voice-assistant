import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    return NextResponse.json({
      demo: true,
      message:
        "Demo mode is enabled. Live Sarvam configuration is not required.",
    });
  }

  const org_id = process.env.SARVAM_ORG_ID;
  const workspace_id = process.env.SARVAM_WORKSPACE_ID;
  const app_id = process.env.SARVAM_APP_ID;

  if (!org_id || !workspace_id || !app_id) {
    return NextResponse.json(
      { error: "Sarvam configuration is incomplete." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    org_id,
    workspace_id,
    app_id,
  });
}
