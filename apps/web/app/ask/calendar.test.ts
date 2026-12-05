import { expect, it } from 'vitest';
import { calendarFile } from './calendar';

it('writes one UTC event and folds localized text without splitting code points', () => {
  const startUtc = '1999-01-20T08:30:00.000Z';
  const endUtc = '1999-01-20T09:30:00.000Z';
  const title = 'अच्छा समय: ' + 'आशा,'.repeat(18) + '\n';
  const file = calendarFile({ startUtc, endUtc }, title, 'asha', startUtc);
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(file).toContain('DTSTART:19990120T083000Z\r\nDTEND:19990120T093000Z\r\n');
  expect(file.replace(/\r\n /g, '')).toContain('SUMMARY:' + title.replaceAll(',', '\\,').replace('\n', '\\n'));
  expect(file).not.toContain('ATTENDEE');
  expect(file.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75)).toBe(true);
});
