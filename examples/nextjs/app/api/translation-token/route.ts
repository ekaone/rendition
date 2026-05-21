import { NextResponse } from "next/server";

// POST /api/translation-token
// Mints a short-lived ephemeral client secret from OpenAI.
// The browser uses it as `apiKey` in useTranslationSession — your real
// OPENAI_API_KEY never leaves this server.
export async function POST() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured on the server." },
      { status: 500 }
    );
  }

  const response = await fetch("https://api.openai.com/v1/realtime/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "gpt-realtime-translate" }),
  });

  if (!response.ok) {
    const text = await response.text();
    return NextResponse.json({ error: text }, { status: response.status });
  }

  const data = (await response.json()) as {
    client_secret: { value: string; expires_at: number };
  };

  return NextResponse.json({ clientSecret: data.client_secret.value });
}
