import { type Mock, vi } from "vitest";

type AINamespace = "Proofreader" | "Rewriter" | "Translator";

interface NamespaceSpies {
  create: Mock<(options?: Record<string, unknown>) => Promise<unknown>>;
  availability: Mock<
    (options?: Record<string, unknown>) => Promise<Availability>
  >;
}

interface ProofreaderStub extends NamespaceSpies {
  proofread: Mock<
    (input: string) => ProofreadResult | Promise<ProofreadResult>
  >;
}

interface RewriterStub extends NamespaceSpies {
  rewrite: Mock<(input: string) => string | Promise<string>>;
}

interface TranslatorStub extends NamespaceSpies {
  translate: Mock<(input: string) => string | Promise<string>>;
}

export function makeProofreadResult(correctedInput: string): ProofreadResult {
  return { correctedInput, corrections: [] };
}

export function stubProofreader(
  proofread: (
    input: string,
  ) => ProofreadResult | Promise<ProofreadResult> = makeProofreadResult,
): ProofreaderStub {
  const methods = { proofread: vi.fn(proofread) };
  const spies = installNamespace("Proofreader", methods);

  return { ...methods, ...spies };
}

export function stubRewriter(
  rewrite: (input: string) => string | Promise<string> = (input) => input,
): RewriterStub {
  const methods = { rewrite: vi.fn(rewrite) };
  const spies = installNamespace("Rewriter", methods);

  return { ...methods, ...spies };
}

export function stubTranslator(
  translate: (input: string) => string | Promise<string> = (input) => input,
): TranslatorStub {
  const methods = { translate: vi.fn(translate) };
  const spies = installNamespace("Translator", methods);

  return { ...methods, ...spies };
}

function installNamespace(
  name: AINamespace,
  methods: Record<string, unknown>,
): NamespaceSpies {
  const availability = vi.fn<
    (options?: Record<string, unknown>) => Promise<Availability>
  >(() => Promise.resolve("available"));

  const create = vi.fn<(options?: Record<string, unknown>) => Promise<unknown>>(
    () => Promise.resolve({ destroy: () => undefined, ...methods }),
  );

  vi.stubGlobal(name, { availability, create });

  return { create, availability };
}
