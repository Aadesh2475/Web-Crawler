'use client';

import { CopilotKit } from '@copilotkit/react-core';

// CopilotKit is optional — it only activates when GOOGLE_GENERATIVE_AI_API_KEY
// is set. Without it the rest of the app works normally and no 500s are thrown.
// The NEXT_PUBLIC_ prefix exposes the flag to the browser bundle.
const COPILOT_ENABLED =
  typeof process !== 'undefined' &&
  !!(
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    process.env.NEXT_PUBLIC_COPILOT_ENABLED
  );

export { COPILOT_ENABLED };

export default function CopilotKitProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // If no API key is configured, skip the CopilotKit wrapper entirely.
  // This prevents the recurring "runtime_info_fetch_failed" 500 error spam.
  if (!COPILOT_ENABLED) {
    return <>{children}</>;
  }

  return (
    <CopilotKit runtimeUrl="/api/copilotkit">
      {children}
    </CopilotKit>
  );
}
