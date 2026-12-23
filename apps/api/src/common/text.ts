import { z } from 'zod';

/** One line of text, tidied. */
export const line = (max: number, min = 0) =>
  z
    .string()
    .transform((text) => text.normalize('NFC').replace(/\s+/g, ' ').trim())
    .pipe(
      z
        .string()
        .min(min)
        .max(max)
        .regex(/^\P{Cc}*$/u),
    );
