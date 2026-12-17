import { describe, expect, it } from 'vitest';
import i18n, { setLanguage } from '../i18n';
import { lateByText } from './attendanceStatus';

describe('lateByText', () => {
  it.each([
    [8, '8 min late'],
    [59, '59 min late'],
    [60, '1 h 0 min late'],
    [395, '6 h 35 min late'],
  ])('%i minutes reads "%s"', (minutes, text) => {
    expect(lateByText(i18n.getFixedT('en'), minutes)).toBe(text);
  });

  it('reads in Hindi too', async () => {
    await setLanguage('hi');
    expect(lateByText(i18n.getFixedT('hi'), 395)).toBe('6 घं 35 मिनट देर');
  });
});
