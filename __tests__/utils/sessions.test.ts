import {
  buildCalendarMonthCells,
  combineDeadlineValue,
  compareHhmm,
  parseIsoDateOnly,
  splitDeadlineValue,
  suggestEndTime,
} from '@/utils/date-time-picker';
import {
  formatDeadlineLabel,
  formatRelativeTime,
  formatSessionDateParts,
  formatTimeRange,
  getNotificationDateGroup,
  getSessionStatusMeta,
  getUserInitials,
  parseDateSafely,
} from '@/utils/format';
import {
  extractTimeSlotIdsFromVote,
  getSessionTimeWindow,
  getTimeSlotFallbackCount,
  isActiveSession,
  isDoneSession,
  isPastSession,
  isSessionPastByTime,
  isUpcomingSession,
  mergeSessionVotes,
  partitionScheduleSessions,
  resolveTimeSlotVoteCounts,
  sortPastSessions,
  sortUpcomingSessions,
} from '@/utils/sessions';
import type { SessionDetail, TimeSlot, VoteItem } from '@/types';

function makeSession(overrides: Partial<SessionDetail> = {}): SessionDetail {
  return {
    id: 's1',
    title: 'Trận thứ Tư',
    playDate: '2026-12-30',
    startTime: '18:30',
    endTime: '20:30',
    location: 'Sân Mười Thọ',
    googleMapsUrl: null,
    minPlayers: 10,
    maxPlayers: 16,
    totalCost: null,
    splitCount: null,
    status: 'VOTING',
    cancellationNote: null,
    teams: null,
    voteDeadline: null,
    isVoteLocked: false,
    voteLockedAt: null,
    selectedTimeSlotId: null,
    createdById: 'admin-1',
    payerId: null,
    createdAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

function makeSlot(overrides: Partial<TimeSlot> & { id: string }): TimeSlot {
  return {
    sessionId: 's1',
    startTime: '18:30',
    endTime: '20:30',
    createdAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

function makeVote(overrides: Partial<VoteItem> & { id: string; userId: string }): VoteItem {
  return {
    status: 'JOIN',
    votedAt: '2026-12-21T10:00:00.000Z',
    isCheckedIn: false,
    checkedInAt: null,
    checkInNote: null,
    sessionId: 's1',
    ...overrides,
  };
}

describe('session status helpers', () => {
  it('classifies active vs past statuses strictly', () => {
    expect(isActiveSession(makeSession({ status: 'VOTING' }))).toBe(true);
    expect(isActiveSession(makeSession({ status: 'CONFIRMED' }))).toBe(true);
    expect(isActiveSession(makeSession({ status: 'BOOKED' }))).toBe(true);
    expect(isActiveSession(makeSession({ status: 'COMPLETED' }))).toBe(false);
    expect(isActiveSession(makeSession({ status: 'CANCELLED' }))).toBe(false);

    expect(isPastSession(makeSession({ status: 'COMPLETED' }))).toBe(true);
    expect(isPastSession(makeSession({ status: 'CANCELLED' }))).toBe(true);
    expect(isPastSession(makeSession({ status: 'VOTING' }))).toBe(false);
  });
});

describe('getSessionTimeWindow & time-based classification', () => {
  it('uses matched selectedTimeSlotId when available', () => {
    const session = makeSession({
      playDate: '2026-12-30',
      startTime: '17:00',
      endTime: '22:00',
      selectedTimeSlotId: 'slot-b',
      timeSlots: [
        makeSlot({ id: 'slot-a', startTime: '17:00', endTime: '19:00' }),
        makeSlot({ id: 'slot-b', startTime: '19:30', endTime: '21:00' }),
      ],
    });

    expect(getSessionTimeWindow(session)).toEqual({
      startMs: new Date(2026, 11, 30, 19, 30, 0, 0).getTime(),
      endMs: new Date(2026, 11, 30, 21, 0, 0, 0).getTime(),
    });
  });

  it('spans earliest start and latest end across session and all timeSlots when none selected', () => {
    const session = makeSession({
      playDate: '2026-12-30',
      startTime: '18:30',
      endTime: '20:00',
      timeSlots: [
        makeSlot({ id: 'slot-1', startTime: '17:30', endTime: '19:00' }),
        makeSlot({ id: 'slot-2', startTime: '19:30', endTime: '21:30' }),
      ],
    });

    expect(getSessionTimeWindow(session)).toEqual({
      startMs: new Date(2026, 11, 30, 17, 30, 0, 0).getTime(),
      endMs: new Date(2026, 11, 30, 21, 30, 0, 0).getTime(),
    });
  });

  it('handles overnight matches, missing endTime, missing both times, and invalid playDate', () => {
    const overnight = makeSession({ playDate: '2026-12-30', startTime: '22:00', endTime: '00:30' });
    expect(getSessionTimeWindow(overnight)).toEqual({
      startMs: new Date(2026, 11, 30, 22, 0, 0, 0).getTime(),
      endMs: new Date(2026, 11, 31, 0, 30, 0, 0).getTime(),
    });

    const missingEnd = makeSession({ playDate: '2026-12-30', startTime: '19:00', endTime: '' });
    expect(getSessionTimeWindow(missingEnd)).toEqual({
      startMs: new Date(2026, 11, 30, 19, 0, 0, 0).getTime(),
      endMs: new Date(2026, 11, 30, 21, 0, 0, 0).getTime(),
    });

    const missingBoth = makeSession({ playDate: '2026-12-30', startTime: '', endTime: '' });
    expect(getSessionTimeWindow(missingBoth)).toEqual({
      startMs: new Date(2026, 11, 30, 0, 0, 0, 0).getTime(),
      endMs: new Date(2026, 11, 30, 23, 59, 59, 999).getTime(),
    });

    expect(getSessionTimeWindow(makeSession({ playDate: 'invalid-date' }))).toBeNull();
  });

  it('classifies before kickoff, ongoing, and past matches accurately', () => {
    const session = makeSession({
      playDate: '2026-12-30',
      startTime: '18:30',
      endTime: '20:30',
      status: 'CONFIRMED',
    });

    const beforeKickoff = new Date(2026, 11, 30, 17, 0).getTime();
    const midMatch = new Date(2026, 11, 30, 19, 30).getTime();
    const afterEnd = new Date(2026, 11, 30, 20, 31).getTime();

    expect(isSessionPastByTime(session, beforeKickoff)).toBe(false);
    expect(isUpcomingSession(session, beforeKickoff)).toBe(true);
    expect(isDoneSession(session, beforeKickoff)).toBe(false);

    expect(isSessionPastByTime(session, midMatch)).toBe(false);
    expect(isUpcomingSession(session, midMatch)).toBe(true);
    expect(isDoneSession(session, midMatch)).toBe(false);

    expect(isSessionPastByTime(session, afterEnd)).toBe(true);
    expect(isUpcomingSession(session, afterEnd)).toBe(false);
    expect(isDoneSession(session, afterEnd)).toBe(true);
  });
});

describe('session sorting and partitioning', () => {
  const nowMs = new Date(2026, 11, 24, 12, 0).getTime();

  it('sorts upcoming sessions: future asc (tie-break end asc, createdAt desc), stale active desc, invalid last', () => {
    const futureSoonEarlyEndOld = makeSession({
      id: 'future-1',
      playDate: '2026-12-25',
      startTime: '18:00',
      endTime: '19:30',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    const futureSoonEarlyEndNew = makeSession({
      id: 'future-1-new',
      playDate: '2026-12-25',
      startTime: '18:00',
      endTime: '19:30',
      createdAt: '2026-12-10T00:00:00.000Z',
    });
    const futureSoonLateEnd = makeSession({
      id: 'future-1-late-end',
      playDate: '2026-12-25',
      startTime: '18:00',
      endTime: '20:30',
    });
    const futureLater = makeSession({
      id: 'future-2',
      playDate: '2026-12-28',
      startTime: '18:00',
      endTime: '20:00',
    });
    const staleNewer = makeSession({
      id: 'stale-newer',
      playDate: '2026-12-23',
      startTime: '18:00',
      endTime: '20:00',
    });
    const staleOlder = makeSession({
      id: 'stale-older',
      playDate: '2026-12-18',
      startTime: '18:00',
      endTime: '20:00',
    });
    const invalidDate = makeSession({ id: 'invalid', playDate: 'not-a-date' });

    const sorted = sortUpcomingSessions(
      [
        invalidDate,
        staleOlder,
        futureLater,
        futureSoonEarlyEndOld,
        staleNewer,
        futureSoonLateEnd,
        futureSoonEarlyEndNew,
      ],
      nowMs,
    );

    expect(sorted.map((s) => s.id)).toEqual([
      'future-1-new',
      'future-1',
      'future-1-late-end',
      'future-2',
      'stale-newer',
      'stale-older',
      'invalid',
    ]);
  });

  it('sorts past sessions newest-first with invalid dates last', () => {
    const oldest = makeSession({ id: 'old', playDate: '2026-11-01', status: 'COMPLETED' });
    const newest = makeSession({ id: 'new', playDate: '2026-12-20', status: 'COMPLETED' });
    const invalid = makeSession({ id: 'bad', playDate: '', status: 'CANCELLED' });

    expect(sortPastSessions([invalid, oldest, newest]).map((s) => s.id)).toEqual([
      'new',
      'old',
      'bad',
    ]);
  });

  it('strictly partitions sessions into upcoming and done with zero duplicates or gaps', () => {
    const sessions = [
      makeSession({ id: 'u-future', playDate: '2026-12-29', status: 'VOTING' }),
      makeSession({ id: 'u-ongoing', playDate: '2026-12-24', startTime: '11:00', endTime: '13:00', status: 'BOOKED' }),
      makeSession({ id: 'd-past-active', playDate: '2026-12-20', status: 'CONFIRMED' }),
      makeSession({ id: 'd-completed', playDate: '2026-12-28', status: 'COMPLETED' }),
      makeSession({ id: 'd-cancelled', playDate: '2026-12-30', status: 'CANCELLED' }),
    ];

    const result = partitionScheduleSessions(sessions, nowMs);
    expect(result.upcoming.map((s) => s.id)).toEqual(['u-ongoing', 'u-future']);
    expect(result.done.map((s) => s.id)).toEqual(['d-cancelled', 'd-completed', 'd-past-active']);

    const combinedIds = [...result.upcoming, ...result.done].map((s) => s.id);
    expect(new Set(combinedIds).size).toBe(sessions.length);
  });
});

describe('vote extraction, merging, and slot vote counts', () => {
  it('extracts deduplicated trimmed timeSlot IDs across flat, nested, and string formats', () => {
    const vote = makeVote({
      id: 'v1',
      userId: 'u1',
      timeSlotVotes: [
        { timeSlotId: ' slot-a ' },
        { timeSlot: { id: 'slot-b' } },
        'slot-a' as unknown as { timeSlotId: string },
        '  slot-c  ' as unknown as { timeSlotId: string },
        { timeSlotId: '   ' },
      ],
    });

    expect(extractTimeSlotIdsFromVote(vote)).toEqual(['slot-a', 'slot-b', 'slot-c']);
    expect(extractTimeSlotIdsFromVote(null)).toEqual([]);
    expect(extractTimeSlotIdsFromVote(undefined)).toEqual([]);
  });

  it('merges session and primary votes by id/userId, preserving slot selections and falling back on nullish isCheckedIn', () => {
    const sessionVotes = [
      makeVote({
        id: 'v1',
        userId: 'u1',
        isCheckedIn: true,
        timeSlotVotes: [{ timeSlotId: 'slot-1' }],
      }),
      makeVote({ id: 'v2', userId: 'u2', status: 'DECLINE', isCheckedIn: true }),
    ];
    const primaryVotes = [
      makeVote({
        id: 'v1',
        userId: 'u1',
        isCheckedIn: undefined as unknown as boolean,
        timeSlotVotes: [],
      }),
      makeVote({
        id: 'v2',
        userId: 'u2',
        status: 'DECLINE',
        isCheckedIn: false,
      }),
      makeVote({
        id: 'v3',
        userId: 'u3',
        status: 'JOIN',
        timeSlotVotes: [{ timeSlotId: 'slot-2' }],
      }),
    ];

    const merged = mergeSessionVotes(primaryVotes, sessionVotes);
    expect(merged).toHaveLength(3);
    const v1 = merged.find((v) => v.userId === 'u1');
    expect(v1?.isCheckedIn).toBe(true);
    expect(v1?.timeSlotVotes).toEqual([{ timeSlotId: 'slot-1' }]);
    const v2 = merged.find((v) => v.userId === 'u2');
    expect(v2?.isCheckedIn).toBe(false);
  });

  it('counts only deduplicated JOIN voters per slot and returns 0 when all votes are DECLINE', () => {
    const slots = [makeSlot({ id: 'slot-a' }), makeSlot({ id: 'slot-b' })];
    const votes = [
      makeVote({
        id: 'v1',
        userId: 'u1',
        status: 'JOIN',
        timeSlotVotes: [{ timeSlotId: 'slot-a' }, { timeSlotId: 'slot-a' }],
      }),
      makeVote({
        id: 'v2',
        userId: 'u2',
        status: 'JOIN',
        timeSlotVotes: [{ timeSlotId: 'slot-a' }, { timeSlotId: 'slot-b' }],
      }),
      makeVote({
        id: 'v3',
        userId: 'u3',
        status: 'DECLINE',
        timeSlotVotes: [{ timeSlotId: 'slot-a' }],
      }),
      makeVote({
        id: 'v4',
        userId: 'u4',
        status: 'MAYBE',
        timeSlotVotes: [{ timeSlotId: 'slot-b' }],
      }),
    ];

    expect(resolveTimeSlotVoteCounts(slots, votes)).toEqual({
      'slot-a': 2,
      'slot-b': 1,
    });

    const onlyDeclines = [
      makeVote({ id: 'v1', userId: 'u1', status: 'DECLINE', timeSlotVotes: [{ timeSlotId: 'slot-a' }] }),
    ];
    expect(resolveTimeSlotVoteCounts(slots, onlyDeclines)).toEqual({
      'slot-a': 0,
      'slot-b': 0,
    });
  });

  it('falls back to slot counters/relations capped by maxJoiners when votes lack timeSlotVotes', () => {
    const slots = [
      makeSlot({ id: 'slot-a', _count: { votes: 5 } }),
      makeSlot({ id: 'slot-b', votesCount: 1 }),
      makeSlot({ id: 'slot-c', voteCount: 0 }),
    ];
    const joinVotes = [
      makeVote({ id: 'v1', userId: 'u1', status: 'JOIN' }),
      makeVote({ id: 'v2', userId: 'u2', status: 'JOIN' }),
    ];

    expect(resolveTimeSlotVoteCounts(slots, joinVotes)).toEqual({
      'slot-a': 2,
      'slot-b': 1,
      'slot-c': 0,
    });

    expect(resolveTimeSlotVoteCounts(slots, [])).toEqual({
      'slot-a': 5,
      'slot-b': 1,
      'slot-c': 0,
    });
  });

  it('deduplicates and filters slot.votes / slot.timeSlotVotes arrays in fallback counting', () => {
    const slotWithVotes = makeSlot({
      id: 'slot-v',
      votes: [
        { vote: { id: 'v1', userId: 'u1', status: 'JOIN' } },
        { vote: { id: 'v1', userId: 'u1', status: 'JOIN' } }, // duplicate user
        { vote: { id: 'v2', userId: 'u2', status: 'DECLINE' } },
        { vote: { id: 'v3', userId: 'u3', status: 'MAYBE' } },
        { vote: { id: 'v4', userId: 'u4', status: 'JOIN' } },
      ],
    });
    expect(getTimeSlotFallbackCount(slotWithVotes)).toBe(2);

    const slotWithRefs = makeSlot({
      id: 'slot-r',
      timeSlotVotes: [
        { voteId: 'v1', userId: 'u1' },
        { voteId: 'v2', userId: 'u2' },
        { voteId: 'v9', userId: 'u9' },
        { id: 'anon-entry' },
      ],
    });
    expect(
      getTimeSlotFallbackCount(
        slotWithRefs,
        new Set(['v1']),
        new Set(['u1']),
        true,
      ),
    ).toBe(2); // u1 matches joinIds, anon-entry has no voteId/userId so not filtered out

    const joinVotes = [
      makeVote({ id: 'v1', userId: 'u1', status: 'JOIN' }),
      makeVote({ id: 'v4', userId: 'u4', status: 'JOIN' }),
    ];
    expect(resolveTimeSlotVoteCounts([slotWithVotes, slotWithRefs], joinVotes)).toEqual({
      'slot-v': 2,
      'slot-r': 2,
    });
  });
});

describe('date-time-picker and format helpers', () => {
  it('validates strict YYYY-MM-DD dates including leap years', () => {
    expect(parseIsoDateOnly('2024-02-29')).not.toBeNull();
    expect(parseIsoDateOnly('2026-02-31')).toBeNull();
    expect(parseIsoDateOnly('2026-13-01')).toBeNull();
    expect(parseIsoDateOnly('24/12/2026')).toBeNull();
  });

  it('builds Monday-first calendar month cells as a multiple of 7 with isToday flagged', () => {
    // 2026-12-01 is Tuesday -> 1 leading blank (Monday)
    const cells = buildCalendarMonthCells(2026, 11, '2026-12-24');
    expect(cells.length % 7).toBe(0);
    expect(cells[0]).toBeNull();
    expect(cells[1]).toEqual({ iso: '2026-12-01', day: 1, isToday: false });
    expect(cells.find((cell) => cell?.iso === '2026-12-24')?.isToday).toBe(true);
    expect(cells.filter((cell) => cell?.isToday)).toHaveLength(1);
  });

  it('splits/combines deadlines, compares HH:mm, and suggests end times capped at 23:45', () => {
    expect(splitDeadlineValue('2026-12-28 19:30')).toEqual({ date: '2026-12-28', time: '19:30' });
    expect(splitDeadlineValue('2026-12-28T08:15:00Z')).toEqual({ date: '2026-12-28', time: '08:15' });
    expect(combineDeadlineValue('2026-12-28', '')).toBe('2026-12-28 20:00');
    expect(combineDeadlineValue('', '19:00')).toBe('');

    expect(compareHhmm('09:30', '18:00')).toBeLessThan(0);
    expect(compareHhmm('18:30', '18:30')).toBe(0);
    expect(compareHhmm('21:00', '19:45')).toBeGreaterThan(0);

    expect(suggestEndTime('18:30')).toBe('20:00');
    expect(suggestEndTime('23:00')).toBe('23:45');
    expect(suggestEndTime('invalid')).toBe('20:00');
  });

  it('maps session status labels and user initials', () => {
    expect(getSessionStatusMeta('VOTING')).toEqual({ label: 'Đang vote giờ', tone: 'primary' });
    expect(getSessionStatusMeta('BOOKED', false)).toEqual({ label: 'Đã chốt sân', tone: 'primary' });
    expect(getSessionStatusMeta('BOOKED', true)).toEqual({ label: 'Đã chia đội', tone: 'primary' });
    expect(getSessionStatusMeta('CANCELLED')).toEqual({ label: 'Đã huỷ', tone: 'danger' });

    expect(getUserInitials('Phạm Xuân Vũ')).toBe('PV');
    expect(getUserInitials('HitDad')).toBe('HI');
    expect(getUserInitials('   ')).toBe('HD');
  });

  it('parses dates safely without UTC midnight off-by-one shift', () => {
    const localOnly = parseDateSafely('2026-12-30');
    expect(localOnly?.getFullYear()).toBe(2026);
    expect(localOnly?.getMonth()).toBe(11);
    expect(localOnly?.getDate()).toBe(30);

    const utcMidnight = parseDateSafely('2026-12-30T00:00:00.000Z');
    expect(utcMidnight?.getFullYear()).toBe(2026);
    expect(utcMidnight?.getMonth()).toBe(11);
    expect(utcMidnight?.getDate()).toBe(30);

    expect(parseDateSafely('2026-12-30T14:30:00.000Z')).not.toBeNull();
    expect(parseDateSafely('')).toBeNull();
    expect(parseDateSafely('bad')).toBeNull();
  });

  it('formats session date parts, time ranges, and deadline labels', () => {
    const currentYear = new Date().getFullYear();
    const parts = formatSessionDateParts(`${currentYear}-12-30T00:00:00.000Z`);
    expect(parts.dayNumber).toBe('30');
    expect(parts.monthNumber).toBe(12);
    expect(parts.monthKey).toBe(`${currentYear}-12`);
    expect(parts.monthLabel).toBe('Th 12');
    expect(parts.monthHeading).toBe('Tháng 12');
    expect(parts.dateDisplay).toBe('30.12');
    expect(parts.slashDate).toBe('30/12');
    expect(parts.isoDateOnly).toBe(`${currentYear}-12-30`);

    const otherYearParts = formatSessionDateParts('2029-01-05');
    expect(otherYearParts.monthHeading).toBe('Tháng 1/2029');
    expect(formatSessionDateParts('invalid')).toMatchObject({
      dayNumber: '--',
      monthHeading: 'Khác',
      dateDisplay: '--.--',
      slashDate: '--/--',
    });

    expect(formatTimeRange('18:30', '20:30')).toBe('18:30 – 20:30');
    expect(formatTimeRange('18:30', '')).toBe('18:30');
    expect(formatTimeRange('', '')).toBe('--:--');

    const localDeadline = new Date(2026, 11, 28, 19, 5).toISOString();
    expect(formatDeadlineLabel(localDeadline)).toBe('Chốt lúc 19:05, 28/12');
    expect(formatDeadlineLabel(null)).toBeNull();
    expect(formatDeadlineLabel('not-a-date')).toBeNull();
  });

  describe('relative time and notification date groups', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date(2026, 11, 24, 15, 0, 0));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('formats relative timestamps and groups notifications by day', () => {
      const thirtySecAgo = new Date(2026, 11, 24, 14, 59, 30).toISOString();
      const fifteenMinAgo = new Date(2026, 11, 24, 14, 45, 0).toISOString();
      const threeHoursAgo = new Date(2026, 11, 24, 12, 0, 0).toISOString();
      const yesterday = new Date(2026, 11, 23, 21, 5, 0).toISOString();
      const fiveDaysAgo = new Date(2026, 11, 19, 9, 0, 0).toISOString();

      expect(formatRelativeTime(thirtySecAgo)).toBe('Vừa xong');
      expect(getNotificationDateGroup(thirtySecAgo)).toBe('Hôm nay');

      expect(formatRelativeTime(fifteenMinAgo)).toBe('15 phút');
      expect(getNotificationDateGroup(fifteenMinAgo)).toBe('Hôm nay');

      expect(formatRelativeTime(threeHoursAgo)).toBe('3 giờ');
      expect(getNotificationDateGroup(threeHoursAgo)).toBe('Hôm nay');

      expect(formatRelativeTime(yesterday)).toBe('21:05');
      expect(getNotificationDateGroup(yesterday)).toBe('Hôm qua');

      expect(formatRelativeTime(fiveDaysAgo)).toBe('19/12');
      expect(getNotificationDateGroup(fiveDaysAgo)).toBe('Trước đó');

      expect(formatRelativeTime('invalid')).toBe('');
      expect(getNotificationDateGroup('invalid')).toBe('Trước đó');
    });
  });
});
