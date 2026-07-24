import {
  CopilotRuntime,
  GoogleGenerativeAIAdapter,
  copilotRuntimeNextJSAppRouterEndpoint,
} from '@copilotkit/runtime';
import { NextRequest, NextResponse } from 'next/server';

// CopilotKit needs GOOGLE_GENERATIVE_AI_API_KEY.
// It may also be stored under NEXT_PUBLIC_GEMINI_API_KEY — support both.
const GEMINI_KEY =
  process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
  process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
  '';

// Build the adapter once, only if we have a key.
// If no key is present we still export a handler that returns a clear 503
// so the rest of the app is not blocked by this single missing credential.
let runtime: CopilotRuntime | null = null;
let serviceAdapter: GoogleGenerativeAIAdapter | null = null;

if (GEMINI_KEY) {
  try {
    serviceAdapter = new GoogleGenerativeAIAdapter({
      model: 'gemini-2.0-flash',
    });
    runtime = new CopilotRuntime();
  } catch (err) {
    console.warn('[CopilotKit] Failed to initialise GoogleGenerativeAIAdapter:', err);
  }
} else {
  console.warn(
    '[CopilotKit] GOOGLE_GENERATIVE_AI_API_KEY is not set. ' +
    'CopilotKit AI features will be disabled. ' +
    'Add it to frontend/.env.local to enable them.'
  );
}

export const POST = async (req: NextRequest) => {
  // No key → return a clean JSON 503 instead of an unhandled 500
  if (!runtime || !serviceAdapter) {
    return NextResponse.json(
      {
        error: 'CopilotKit is not configured.',
        hint:  'Add GOOGLE_GENERATIVE_AI_API_KEY to frontend/.env.local and restart the dev server.',
      },
      { status: 503 }
    );
  }

  try {
    const { handleRequest } = copilotRuntimeNextJSAppRouterEndpoint({
      runtime,
      serviceAdapter,
      endpoint: '/api/copilotkit',
    });
    return handleRequest(req);
  } catch (err: any) {
    console.error('[CopilotKit] Runtime error:', err);
    return NextResponse.json(
      { error: 'CopilotKit runtime error', detail: err?.message },
      { status: 500 }
    );
  }
};
