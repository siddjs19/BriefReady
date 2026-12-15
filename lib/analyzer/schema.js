/**
 * The contract between the model and the app.
 * A model response that does not satisfy this schema is rejected outright and the
 * deterministic engine is used instead, so a malformed reply can never reach the UI.
 */
import { z } from "zod";

export const REQUIREMENT_TYPES = [
  "deliverable",
  "feature",
  "constraint",
  "date",
  "dependency",
  "responsibility",
  "decision",
];

export const STATUSES = ["confirmed", "unclear", "missing"];

export const RawRequirement = z.object({
  type: z.enum(REQUIREMENT_TYPES),
  text: z.string().trim().min(3).max(300),
  status: z.enum(STATUSES),
  evidence: z.string().trim().max(400).nullable().optional(),
  note: z.string().trim().max(400).nullable().optional(),
  vagueTerms: z.array(z.string().trim().max(40)).max(8).optional(),
});

export const RawQuestion = z.object({
  text: z.string().trim().min(5).max(300),
  priority: z.coerce.number().int().min(1).max(3).default(2),
  reason: z.string().trim().max(300).optional(),
});

export const RawAnalysis = z.object({
  projectTitle: z.string().trim().max(120).nullable().optional(),
  summary: z.string().trim().max(600).optional(),
  requirements: z.array(RawRequirement).min(1).max(40),
  questions: z.array(RawQuestion).max(15).optional(),
});

/** Shape returned to the browser. */
export const Analysis = z.object({
  meta: z.object({
    engine: z.enum(["openrouter", "deterministic"]),
    engineLabel: z.string(),
    model: z.string().nullable(),
    generatedAt: z.string(),
    durationMs: z.number(),
    warnings: z.array(z.string()),
  }),
  source: z.object({ text: z.string(), chars: z.number(), words: z.number() }),
  project: z.object({
    title: z.string().nullable(),
    titleStatus: z.enum(STATUSES),
    summary: z.string(),
  }),
  requirements: z.array(
    z.object({
      id: z.string(),
      type: z.enum(REQUIREMENT_TYPES),
      text: z.string(),
      status: z.enum(STATUSES),
      evidence: z.string().nullable(),
      evidenceRange: z.object({ start: z.number(), end: z.number() }).nullable(),
      evidenceVerified: z.boolean(),
      vagueTerms: z.array(z.string()),
      note: z.string().nullable(),
      origin: z.enum(["auto", "user"]),
    })
  ),
  questions: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      priority: z.number(),
      reason: z.string().nullable(),
    })
  ),
  checklist: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      status: z.enum(["confirmed", "tbc"]),
      requirementId: z.string().nullable(),
    })
  ),
  stats: z.object({
    confirmed: z.number(),
    unclear: z.number(),
    missing: z.number(),
    evidenceVerified: z.number(),
    evidenceChecked: z.number(),
    questions: z.number(),
  }),
  coverage: z.object({
    total: z.number(),
    covered: z.number(),
    unread: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })),
  }),
});
