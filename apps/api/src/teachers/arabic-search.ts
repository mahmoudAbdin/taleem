import { type SQL, sql, type SQLWrapper } from 'drizzle-orm';

// People write the same Arabic word in several ways: أحمد or احمد, فاطمة or فاطمه, with or without marks.
const FROM = 'أإآٱىةؤئ';
const TO = 'اااايهوي';
const MARKS = '[\u0640\u064B-\u0652\u0670]';

/** The spelling used for comparing. `searchForm` does the same inside the database: keep them equal. */
export const toSearchForm = (text: string) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(new RegExp(MARKS, 'g'), '')
    .replace(
      new RegExp(`[${FROM}]`, 'g'),
      (letter) => TO[FROM.indexOf(letter)],
    );

export const searchForm = (column: SQLWrapper): SQL =>
  sql`translate(regexp_replace(lower(${column}), ${sql.raw(`'${MARKS}'`)}, '', 'g'), ${sql.raw(`'${FROM}', '${TO}'`)})`;

/** The words of a search as LIKE patterns. */
export const searchPatterns = (text: string) =>
  toSearchForm(text)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((word) => `%${word.replace(/[\\%_]/g, '\\$&')}%`);
