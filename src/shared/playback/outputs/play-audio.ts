const MEDIA_ERROR_CODES: Record<number, string> = {
  1: "media-aborted",
  2: "media-network",
  3: "media-decode",
  4: "media-src-not-supported",
};

export class AudioPlaybackError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Audio failed to play: ${code}`);
    this.name = "AudioPlaybackError";
    this.code = code;
  }
}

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

  function fail(cause: unknown) {
    release();
    reject(new AudioPlaybackError(describeAudioFailure(cause)));
  }

  audio.addEventListener("ended", finish, listenerOptions);
  audio.addEventListener("error", () => fail(audio.error), listenerOptions);
  signal?.addEventListener("abort", finish, listenerOptions);
  audio.play().catch(fail);

  return promise;
}

function describeAudioFailure(cause: unknown): string {
  if (cause instanceof MediaError) {
    return MEDIA_ERROR_CODES[cause.code] ?? `media-error-${cause.code}`;
  }

  if (cause instanceof Error && cause.name) {
    return cause.name;
  }

  return "audio-error";
}
