import { useRef, useState } from "react";
import {
  appendPhrase,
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

interface MessageRevision {
  message: Message;
  lastEditWasQuickPhrase?: boolean;
}

/** Plays the parts and resolves to whether they played to their end. */
export type PlayMessage = (parts: readonly MessagePart[]) => Promise<boolean>;

export interface UseMessageReturn {
  parts: readonly MessagePart[];
  isWordOpen: boolean;
  labelText: string;
  lastEditWasQuickPhrase: boolean;
  /** Returns whether the edits changed the message. */
  apply: (edits: readonly MessageEdit[]) => boolean;
  play: (editsAfterPlay?: readonly MessageEdit[]) => Promise<void>;
  /** Plays the message without counting it as played. */
  echo: (editsAfterPlay: readonly MessageEdit[]) => Promise<void>;
  appendQuickPhrase: (input: string, language: string) => void;
  replaceWithText: (input: string, language: string | undefined) => void;
  backspace: () => void;
  clear: () => void;
  undo: () => void;
}

export function useMessage(
  playMessage: PlayMessage,
  initialMessage: Message = EMPTY_MESSAGE,
): UseMessageReturn {
  const { shouldClearAfterPlayback } = useMessagePreferences();
  const [revision, setRevision] = useState<MessageRevision>({
    message: initialMessage,
  });
  const revisionRef = useRef(revision);
  const undoStackRef = useRef<MessageRevision[]>([]);
  const { message, lastEditWasQuickPhrase = false } = revision;
  const labelText = message.parts.map((part) => part.label).join(" ");

  function messageToEdit() {
    return shouldClearAfterPlayback
      ? revisionRef.current.message
      : markPlayed(revisionRef.current.message, false);
  }

  // Saved on every change: mobile systems end hidden pages without warning.
  function commit(nextRevision: MessageRevision) {
    const { message: next } = nextRevision;
    revisionRef.current = nextRevision;
    setRevision(nextRevision);

    // Clear the saved draft so the next person never sees the played message.
    const isDueToBeReplaced = next.hasPlayed && shouldClearAfterPlayback;
    saveMessageDraft(isDueToBeReplaced ? EMPTY_MESSAGE : next);
  }

  function commitUndoable(next: MessageRevision) {
    const undoStack = undoStackRef.current;
    undoStack.push(revisionRef.current);
    if (undoStack.length > UNDO_LIMIT) {
      undoStack.shift();
    }

    commit(next);
  }

  function editFrom(base: Message, edits: readonly MessageEdit[]) {
    const edited = applyEdits(base, edits);
    if (edited !== base) {
      commitUndoable({ message: edited });
    }

    return edited;
  }

  function apply(edits: readonly MessageEdit[]): boolean {
    const current = messageToEdit();

    return editFrom(current, edits) !== current;
  }

  // A change to hasPlayed alone must not discard pending edits.
  function applyIfUnchanged(since: Message, edits: readonly MessageEdit[]) {
    const current = revisionRef.current.message;
    if (!hasSameContent(current, since)) {
      return undefined;
    }

    return editFrom(markPlayed(current, false), edits);
  }

  function setPlayed(hasPlayed: boolean) {
    const current = revisionRef.current.message;
    const next = markPlayed(current, hasPlayed);
    if (next !== current) {
      commit({ ...revisionRef.current, message: next });
    }
  }

  // Applying :clear early would hide the message while it is still playing.
  async function play(editsAfterPlay: readonly MessageEdit[] = []) {
    // Start first so a synchronous setup failure preserves the played flag.
    const completion = playMessage(revisionRef.current.message.parts);
    setPlayed(false);
    const playingMessage = revisionRef.current.message;

    const hasCompleted = await completion;
    if (!hasCompleted) {
      return;
    }

    const edited = applyIfUnchanged(playingMessage, editsAfterPlay);
    if (edited && hasSameContent(edited, playingMessage)) {
      setPlayed(true);
    }
  }

  // An echo leaves the word open so the next letter can extend it.
  async function echo(editsAfterPlay: readonly MessageEdit[]) {
    const echoed = revisionRef.current.message;

    const hasCompleted = await playMessage(echoed.parts);
    if (hasCompleted) {
      applyIfUnchanged(echoed, editsAfterPlay);
    }
  }

  function appendQuickPhrase(input: string, language: string) {
    commitUndoable({
      message: appendPhrase(messageToEdit(), input, language),
      lastEditWasQuickPhrase: true,
    });
  }

  function replaceWithText(input: string, language: string | undefined) {
    commitUndoable({ message: createMessageFromText(input, language) });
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

    commit({ ...previous, message: markPlayed(previous.message, false) });
  }

  return {
    parts: message.parts,
    isWordOpen: message.isWordOpen,
    labelText,
    lastEditWasQuickPhrase,
    apply,
    play,
    echo,
    appendQuickPhrase,
    replaceWithText,
    backspace,
    clear,
    undo,
  };
}
