/**
 * Compact MCQ authoring format, the same as Pondr's: the right answer always comes first,
 * then three distractors. The site moves the answer to a different slot per question.
 * Explanations and options are plain text with optional `inline code`.
 */
export type Difficulty = "Easy" | "Medium" | "Hard";

export type QuestionBlueprint = readonly [
  title: string,
  difficulty: Difficulty,
  chapter: string, // chapter slug from curriculum.ts
  prompt: string,
  answer: string,
  distractorOne: string,
  distractorTwo: string,
  distractorThree: string,
  explanation: string,
  snippet?: string,
];
