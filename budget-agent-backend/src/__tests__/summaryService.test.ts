import { summaryService } from '../services/summaryService';

describe('SummaryService', () => {
  describe('getPeriodDates', () => {
    it('should return correct dates for this_month', () => {
      const { start, end, label } = summaryService.getPeriodDates('this_month');

      const now = new Date();
      const expectedStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const expectedEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      expect(start.getFullYear()).toBe(expectedStart.getFullYear());
      expect(start.getMonth()).toBe(expectedStart.getMonth());
      expect(start.getDate()).toBe(1);

      expect(end.getMonth()).toBe(expectedEnd.getMonth());
      expect(end.getDate()).toBe(expectedEnd.getDate());

      expect(label).toBeDefined();
      expect(typeof label).toBe('string');
    });

    it('should return correct dates for last_month', () => {
      const { start, end } = summaryService.getPeriodDates('last_month');

      const now = new Date();
      const expectedMonth = now.getMonth() - 1;
      const expectedYear = expectedMonth < 0 ? now.getFullYear() - 1 : now.getFullYear();
      const normalizedMonth = expectedMonth < 0 ? 11 : expectedMonth;

      expect(start.getMonth()).toBe(normalizedMonth);
      expect(start.getDate()).toBe(1);
    });

    it('should return correct dates for this_year', () => {
      const { start, end } = summaryService.getPeriodDates('this_year');

      const now = new Date();

      expect(start.getFullYear()).toBe(now.getFullYear());
      expect(start.getMonth()).toBe(0);
      expect(start.getDate()).toBe(1);

      expect(end.getFullYear()).toBe(now.getFullYear());
      expect(end.getMonth()).toBe(11);
      expect(end.getDate()).toBe(31);
    });
  });
});
