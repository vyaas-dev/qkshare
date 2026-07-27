export const AUTH_DELAY_MS = 500;

export function applyAuthDelay(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, AUTH_DELAY_MS);
  });
}
