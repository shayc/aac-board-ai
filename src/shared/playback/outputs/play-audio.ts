interface PlayAudioOptions {
  signal?: AbortSignal;
}

export function playAudio(
  src: string,
  { signal }: PlayAudioOptions = {},
): Promise<void> {
  if (signal?.aborted) {
    return Promise.resolve();
  }

  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const audio = new Audio(src);
  const settled = new AbortController();
  const listenerOptions = { signal: settled.signal };

  function release() {
    settled.abort();
    audio.pause();
  }

  function finish() {
    release();
    resolve();
  }

  // Browser error messages can include the media URL, so name only the reason.
  function fail(reason: string) {
    release();
    reject(new Error(`Audio failed to play: ${reason}`));
  }

  audio.addEventListener("ended", finish, listenerOptions);
  audio.addEventListener(
    "error",
    () => fail(`media error ${audio.error?.code ?? "unknown"}`),
    listenerOptions,
  );
  signal?.addEventListener("abort", finish, listenerOptions);
  audio.play().catch((error: unknown) => {
    fail(error instanceof Error ? error.name : "unknown");
  });

  return promise;
}
