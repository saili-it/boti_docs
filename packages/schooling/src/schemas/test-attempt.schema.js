import { z } from 'zod';

// Public submission of a test attempt: for each question, the option ids the
// applicant selected (0..n — the question may have several correct answers).
export const submitAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOptionIds: z.array(z.string().min(1)).max(10),
      })
    )
    .max(200),
});
