import { containsSensitiveWord } from "@/lib/sensitive-words";

export type SentenceValidation =
  | { ok: true; content: string }
  | { ok: false; code: "invalid_content" | "sensitive_content" };

export function validateSentence(raw: string): SentenceValidation {
  const content = Array.from(raw.trim()).join("");

  if (!content || content.length > 10) {
    return { ok: false, code: "invalid_content" };
  }
  if (/[\u0000-\u001f\u007f]/u.test(content)) {
    return { ok: false, code: "invalid_content" };
  }
  if (containsSensitiveWord(content)) {
    return { ok: false, code: "sensitive_content" };
  }

  return { ok: true, content };
}
