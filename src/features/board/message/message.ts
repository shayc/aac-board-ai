import { assertNever } from "@shared/utils/assert-never";
import { randomId } from "@shared/utils/random-id";

export const EMPTY_MESSAGE: Message = {
  parts: [],
  isWordOpen: false,
  hasPlayed: false,
};

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});

export interface TilePart {
  readonly kind: "tile";
  readonly id: string;
  readonly label: string;
  readonly language: string | undefined;
  readonly vocalization?: string;
  readonly imageSrc?: string;
  readonly soundSrc?: string;
}

export interface TextPart {
  readonly kind: "text";
  readonly id: string;
  readonly label: string;
  readonly language: string | undefined;
}

/**
 * Each occurrence has its own ID, even repeats of one tile. Its language, when
 * known, can differ from the communication language and from part to part.
 */
export type MessagePart = TilePart | TextPart;

export interface Message {
  readonly parts: readonly MessagePart[];
  /** The caret is at the last letter, with no space to backspace first. */
  readonly isWordOpen: boolean;
  /** Spelling after a complete phrase starts a new word without inserting a space. */
  readonly isAtPhraseEnd?: true;
  /**
   * True after the message finishes playing unchanged. Changing the message
   * resets it. The message stays visible for listeners to read. With clearing
   * enabled, the next tile or letter starts a new message.
   */
  readonly hasPlayed: boolean;
}

export type MessageEdit =
  | { readonly kind: "tile"; readonly part: TilePart }
  | {
      readonly kind: "spell";
      readonly text: string;
      readonly language: string | undefined;
    }
  | {
      readonly kind: "phrase";
      readonly text: string;
      readonly language: string;
    }
  | { readonly kind: "space" }
  | { readonly kind: "backspace" }
  | { readonly kind: "clear" };

export function createTilePart(
  content: Omit<TilePart, "kind" | "id">,
): TilePart {
  return { ...content, kind: "tile", id: randomId() };
}

export function createTextPart(
  label: string,
  language: string | undefined,
): TextPart {
  return { kind: "text", id: randomId(), label, language };
}

export function createMessageFromText(
  text: string,
  language: string | undefined,
): Message {
  const words = text.match(/\S+/g) ?? [];

  return {
    parts: words.map((word) => createTextPart(word, language)),
    isWordOpen: words.length > 0,
    hasPlayed: false,
  };
}

export function appendTilePart(message: Message, part: TilePart): Message {
  const { parts } = messageToAddTo(message);

  return { parts: [...parts, part], isWordOpen: false, hasPlayed: false };
}

export function spell(
  message: Message,
  text: string,
  language: string | undefined,
): Message {
  if (!text) {
    return message;
  }

  const { parts, isWordOpen, isAtPhraseEnd } = messageToAddTo(message);
  const lastPart = parts.at(-1);
  if (!isWordOpen || isAtPhraseEnd || lastPart?.kind !== "text") {
    return {
      parts: [...parts, createTextPart(text, language)],
      isWordOpen: true,
      hasPlayed: false,
    };
  }

  return {
    parts: parts.with(-1, { ...lastPart, label: `${lastPart.label}${text}` }),
    isWordOpen: true,
    hasPlayed: false,
  };
}

export function closeWord(message: Message): Message {
  if (!message.isWordOpen || message.hasPlayed) {
    return message;
  }

  return { parts: message.parts, isWordOpen: false, hasPlayed: false };
}

export function markPlayed(message: Message, hasPlayed: boolean): Message {
  if (message.hasPlayed === hasPlayed) {
    return message;
  }

  return { ...message, hasPlayed };
}

export function hasSameContent(first: Message, second: Message): boolean {
  return (
    first.parts === second.parts &&
    first.isWordOpen === second.isWordOpen &&
    first.isAtPhraseEnd === second.isAtPhraseEnd
  );
}

export function applyBackspace(message: Message): Message {
  const lastPart = message.parts.at(-1);
  if (!lastPart) {
    return message;
  }

  if (lastPart.kind === "tile") {
    return removeLastPart(message);
  }

  if (!message.isWordOpen) {
    return { parts: message.parts, isWordOpen: true, hasPlayed: false };
  }

  const label = removeLastGrapheme(lastPart.label);
  if (!label) {
    return removeLastPart(message);
  }

  return {
    parts: message.parts.with(-1, { ...lastPart, label }),
    isWordOpen: true,
    hasPlayed: false,
  };
}

export function applyEdits(
  message: Message,
  edits: readonly MessageEdit[],
): Message {
  return edits.reduce(applyEdit, message);
}

function messageToAddTo(message: Message): Message {
  return message.hasPlayed ? EMPTY_MESSAGE : message;
}

function removeLastPart(message: Message): Message {
  return {
    parts: message.parts.slice(0, -1),
    isWordOpen: false,
    hasPlayed: false,
  };
}

function removeLastGrapheme(text: string): string {
  const lastGrapheme = graphemeSegmenter
    .segment(text)
    .containing(text.length - 1);

  return text.slice(0, lastGrapheme?.index ?? 0);
}

function applyEdit(message: Message, edit: MessageEdit): Message {
  switch (edit.kind) {
    case "tile":
      return appendTilePart(message, edit.part);
    case "spell":
      return spell(message, edit.text, edit.language);
    case "phrase": {
      const phrase = createMessageFromText(edit.text, edit.language);
      const { parts } = messageToAddTo(message);
      return {
        ...phrase,
        parts: [...parts, ...phrase.parts],
        isAtPhraseEnd: true,
      };
    }
    case "space":
      return closeWord(message);
    case "backspace":
      return applyBackspace(message);
    case "clear":
      return message.parts.length > 0 ? EMPTY_MESSAGE : message;
    default:
      return assertNever(edit);
  }
}
