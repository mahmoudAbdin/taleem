import { dictionary } from '@zxcvbn-ts/language-common';
import { apiError } from '../common/api-error.js';

export const PASSWORD_MIN = 10;
export const ADMIN_PASSWORD_MIN = 15;
export const PASSWORD_MAX = 128;

/** Common and leaked passwords long enough to pass the length rule. Checked here, never sent anywhere. */
const common = new Set(
  Object.entries(dictionary)
    .filter(([name]) => name.startsWith('passwords'))
    .flatMap(([, words]) => words as string[])
    .map((word) => word.toLowerCase())
    .filter((word) => [...word].length >= PASSWORD_MIN),
);

const RUNS = [
  '01234567890123456789',
  '98765432109876543210',
  'abcdefghijklmnopqrstuvwxyz',
  'qwertyuiopasdfghjklzxcvbnm',
];

export type PasswordProblem =
  'too_short' | 'too_long' | 'too_common' | 'personal';

export function passwordProblem(
  password: string,
  person: { name: string; email: string; role?: string },
): PasswordProblem | null {
  const length = [...password].length;
  if (length < (person.role === 'admin' ? ADMIN_PASSWORD_MIN : PASSWORD_MIN))
    return 'too_short';
  if (length > PASSWORD_MAX) return 'too_long';

  const plain = password.normalize('NFC').toLowerCase();
  // One short piece repeated: "aaaaaaaaaa", "1212121212", "abcabcabcabc".
  const repeated = /^(.{1,4}?)\1+.{0,3}$/su.test(plain);
  if (common.has(plain) || repeated || RUNS.some((run) => run.includes(plain)))
    return 'too_common';

  // The person's own name or email, or Taleem, with little else around it.
  const personal = [
    ...person.name.normalize('NFC').toLowerCase().split(/\s+/),
    person.email.split('@')[0],
    'taleem',
    'تعليم',
  ];
  const rest = personal
    .filter((word) => [...word].length >= 3)
    .sort((a, b) => b.length - a.length)
    .reduce((left, word) => left.replaceAll(word, ''), plain);
  return rest !== plain && [...rest].length < 6 ? 'personal' : null;
}

export function assertGoodPassword(
  password: string,
  person: { name: string; email: string; role?: string },
): void {
  const reason = passwordProblem(password, person);
  if (reason)
    throw apiError(
      400,
      'weak_password',
      `Choose another password (${reason})`,
      { reason },
    );
}
