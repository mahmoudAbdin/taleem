import { type LessonPlace, nextLesson } from './learning.service.js';

const lesson = (
  lessonId: string,
  place: Partial<LessonPlace> = {},
): LessonPlace => ({
  lessonId,
  title: lessonId,
  free: true,
  seconds: null,
  finished: null,
  at: null,
  ...place,
});
const at = (minute: number) => new Date(2026, 0, 1, 0, minute);
const next = (places: LessonPlace[], opensPaid = false) =>
  nextLesson(places, opensPaid)?.lessonId ?? null;

describe('nextLesson', () => {
  const half = { seconds: 90, finished: false };
  const done = { seconds: 600, finished: true };
  it('is the last lesson played, at its place', () => {
    const places = [
      lesson('a', { ...half, at: at(1) }),
      lesson('b', { ...half, at: at(9) }),
      lesson('c', { ...half, at: at(5) }),
    ];
    expect(nextLesson(places, false)).toEqual({
      lessonId: 'b',
      title: 'b',
      seconds: 90,
    });
  });
  it('is the next one after a finished lesson', () => {
    const played = lesson('a', { ...done, at: at(3) });
    const after = lesson('b', { ...done, at: at(1) });
    expect(next([played, after, lesson('c')])).toBe('c');
  });
  it('leaves out paid lessons this person can’t open', () => {
    const places = [
      lesson('a', { ...done, at: at(1) }),
      lesson('b', { free: false }),
      lesson('c'),
    ];
    expect(next(places)).toBe('c');
    expect(next(places, true)).toBe('b');
  });
  it('is nothing before the start and after the end', () => {
    expect(next([lesson('a')])).toBeNull();
    expect(next([lesson('a', { ...done, at: at(1) })])).toBeNull();
    expect(next([])).toBeNull();
  });
});
