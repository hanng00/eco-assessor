export async function withRetries<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 500
): Promise<T> {
  let attempt = 0;
  let lastError: any;

  while (attempt < maxRetries) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      attempt++;
      const backoff = delayMs * 2 ** (attempt - 1);
      console.warn(
        `Attempt ${attempt} failed. Retrying in ${backoff}ms...`,
        err
      );
      await new Promise((res) => setTimeout(res, backoff));
    }
  }

  throw lastError;
}
