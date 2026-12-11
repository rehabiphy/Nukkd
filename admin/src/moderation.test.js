import { describe, expect, test } from 'vitest';
import { toQuery } from './api.js';
import { KINDS, KIND_FOR_TARGET, REPORT_REASONS, REPORT_TARGETS, STATUS_PILLS } from './labels.js';
import { href } from './router.js';

describe('moderation pages', () => {
  test('filters leave out what is not set', () => {
    expect(toQuery({ q: 'cycle', city: '', reported: false, page: 2, ownerId: null })).toBe('q=cycle&page=2');
  });

  test('links carry the page and its filters', () => {
    expect(href(['content', 'posts', 'p1'], { owner: 'u1', ownerName: '' })).toBe('#/content/posts/p1?owner=u1');
    expect(href(['reports', 'open'])).toBe('#/reports/open');
  });

  test('everything people can report opens somewhere in the panel', () => {
    Object.keys(REPORT_TARGETS)
      .filter((t) => t !== 'conversation')
      .forEach((t) => expect(KINDS[KIND_FOR_TARGET[t]]).toBeTruthy());
    expect(REPORT_REASONS.adult).toBe('Adult or sexual content');
  });

  test('every status a filter can pick has a label', () => {
    Object.values(KINDS).forEach((kind) =>
      kind.filters
        .filter((f) => f.key === 'status')
        .forEach((f) => f.options.forEach((o) => expect(STATUS_PILLS[o.value]).toBeTruthy())),
    );
  });
});
