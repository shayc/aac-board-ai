import { useRef, useState } from "react";
import {
  applyEdits,
  createMessageFromText,
  EMPTY_MESSAGE,
  hasSameContent,
  markPlayed,
  type Message,
  type MessageEdit,
  type MessagePart,
} from "./message";
import { saveMessageDraft } from "./message-draft";
import { useMessagePreferences } from "./message-preferences-store";

const UNDO_LIMIT = 100;

const EMPTY_STEP: UndoStep = {
  message: EMPTY_MESSAGE,
  hasNewWords: false,
  endsPlayedMessage: false,
};

/** Plays the parts and resolves to whether they played to their end. */
export type PlayMessage = (parts: readonly MessagePart[]) => Promise<boolean>;

export interface UseMessageReturn {
  parts: readonly MessagePart[];
  isWordOpen: boolean;
  canUndo: boolean;
  labelText: string;
  /** Returns whether the edits changed the message. */
  apply: (edits: readonly MessageEdit[]) => boolean;
  play: (editsAfterPlay?: readonly MessageEdit[]) => Promise<void>;
  /** Plays the message without counting it as played. */
  echo: (editsAfterPlay: readonly MessageEdit[]) => Promise<void>;
  replaceWithText: (input: string, language: string | undefined) => void;
  backspace: () => void;
  clear: () => void;
  undo: () => void;
}

interface UndoStep {
  readonly message: Message;
  /** Whether the message gained words since it last played. */
  readonly hasNewWords: boolean;
  /** Whether the next change began a new message after a played one. */
  readonly endsPlayedMessage: boolean;
}

export function useMessage(
  playMessage: PlayMessage,
  initialMessage: Message = EMPTY_MESSAGE,
): UseMessageReturn {
  const { shouldClearAfterPlayback } = useMessagePreferences();
  const [message, setRenderedMessage] = useState(initialMessage);
  const [canUndo, setCanUndo] = useState(false);
  const messageRef = useRef(message);
  const undoStackRef = useRef<UndoStep[]>([]);
  const hasNewWordsRef = useRef(!initialMessage.hasPlayed);
  const labelText = message.parts.map((part) => part.label).join(" ");

  function messageToEdit() {
    return shouldClearAfterPlayback
      ? messageRef.current
      : markPlayed(messageRef.current, false);
  }

  // Saved on every change: mobile systems end hidden pages without warning.
  function commit(next: Message) {
    messageRef.current = next;
    setRenderedMessage(next);
    setCanUndo(undoStackRef.current.length > 0);

    // Clear the saved draft so the next person never sees the played message.
    const isDueToBeReplaced = next.hasPlayed && shouldClearAfterPlayback;
    saveMessageDraft(isDueToBeReplaced ? EMPTY_MESSAGE : next);
  }

  function commitUndoable(next: Message, endsPlayedMessage = false) {
    const undoStack = undoStackRef.current;
    undoStack.push({
      message: messageRef.current,
      hasNewWords: hasNewWordsRef.current,
      endsPlayedMessage,
    });
    if (undoStack.length > UNDO_LIMIT) {
      undoStack.shift();
    }

    commit(next);
  }

  function commitAddition(next: Message, isNewMessage: boolean) {
    forgetPlayedMessage();
    commitUndoable(next, isNewMessage && !hasNewWordsRef.current);
    hasNewWordsRef.current = true;
  }

  // Undoing past the start of a new message would discard it to bring back one
  // already played. Its first step stays undoable, in case it began by mistake.
  function forgetPlayedMessage() {
    const undoStack = undoStackRef.current;
    const endIndex = undoStack.findLastIndex((step) => step.endsPlayedMessage);
    if (endIndex !== -1) {
      undoStack.splice(0, endIndex + 1, EMPTY_STEP);
    }
  }

  function editFrom(base: Message, edits: readonly MessageEdit[]) {
    const edited = applyEdits(base, edits);
    if (edited === base) {
      return edited;
    }

    // Opening or closing a word moves only the caret, so undoing it would
    // appear to do nothing.
    if (edited.parts === base.parts) {
      commit(edited);
    } else if (edits.some(isAddition)) {
      commitAddition(edited, edited.parts.at(0)?.id !== base.parts.at(0)?.id);
    } else {
      commitUndoable(edited);
    }

    return edited;
  }

  function apply(edits: readonly MessageEdit[]): boolean {
    const current = messageToEdit();

    return editFrom(current, edits) !== current;
  }

  // A change to hasPlayed alone must not discard pending edits.
  function applyIfUnchanged(since: Message, edits: readonly MessageEdit[]) {
    const current = messageRef.current;
    if (!hasSameContent(current, since)) {
      return;
    }

    editFrom(markPlayed(current, false), edits);
  }

  function setPlayed(hasPlayed: boolean) {
    const current = messageRef.current;
    const next = markPlayed(current, hasPlayed);
    if (next !== current) {
      commit(next);
    }
  }

  // Applying :clear early would hide the message while it is still playing.
  async function play(editsAfterPlay: readonly MessageEdit[] = []) {
    // Start first so a synchronous setup failure preserves the played flag.
    const completion = playMessage(messageRef.current.parts);
    setPlayed(false);
    const playingMessage = messageRef.current;

    const hasCompleted = await completion;
    if (!hasCompleted) {
      return;
    }

    // Mark it first so that undo history records it as played.
    if (hasSameContent(messageRef.current, playingMessage)) {
      hasNewWordsRef.current = false;
      setPlayed(true);
      applyIfUnchanged(playingMessage, editsAfterPlay);
    }
  }

  // An echo leaves the word open so the next letter can extend it.
  async function echo(editsAfterPlay: readonly MessageEdit[]) {
    const echoed = messageRef.current;

    const hasCompleted = await playMessage(echoed.parts);
    if (hasCompleted) {
      applyIfUnchanged(echoed, editsAfterPlay);
    }
  }

  function replaceWithText(input: string, language: string | undefined) {
    const { parts, hasPlayed } = messageToEdit();
    commitAddition(
      createMessageFromText(input, language),
      hasPlayed || parts.length === 0,
    );
  }

  function backspace() {
    apply([{ kind: "backspace" }]);
  }

  function clear() {
    apply([{ kind: "clear" }]);
  }

  function undo() {
    const previous = undoStackRef.current.pop();
    if (!previous) {
      return;
    }

    hasNewWordsRef.current = previous.hasNewWords;
    commit(markPlayed(previous.message, false));
  }

  return {
    parts: message.parts,
    isWordOpen: message.isWordOpen,
    canUndo,
    labelText,
    apply,
    play,
    echo,
    replaceWithText,
    backspace,
    clear,
    undo,
  };
}

function isAddition(edit: MessageEdit): boolean {
  return edit.kind === "tile" || edit.kind === "spell";
}
