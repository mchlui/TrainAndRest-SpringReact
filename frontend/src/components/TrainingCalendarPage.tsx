import type { CalendarMonthDto, YearlyTrainingSummaryDto } from '../types/telemetry';
import { MonthlyHistorySection } from './MonthlyHistorySection';
import { IntervalsCalendarSection } from './IntervalsCalendarSection';

interface TrainingCalendarPageProps {
  years: YearlyTrainingSummaryDto[];
  availableYears: number[];
  calendar: CalendarMonthDto | null;
  selectedHistoryYear: number;
  loading: boolean;
  error: string;
  onSelectHistoryYear: (year: number) => void;
  onChangeMonth: (year: number, month: number) => void;
  onGoToday: () => void;
}

export function TrainingCalendarPage({
  years,
  availableYears,
  calendar,
  selectedHistoryYear,
  loading,
  error,
  onSelectHistoryYear,
  onChangeMonth,
  onGoToday,
}: TrainingCalendarPageProps) {
  const activeCalendarYear = calendar?.year ?? selectedHistoryYear;
  const activeCalendarMonth = calendar?.month ?? 0;

  const handleJumpToMonth = (year: number, month: number) => {
    onSelectHistoryYear(year);
    onChangeMonth(year, month);
    const el = document.getElementById('intervals-calendar-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="calendar-page-stack">
      {error && (
        <div className="status-banner" role="status">
          {error}
        </div>
      )}

      <MonthlyHistorySection
        years={years}
        selectedYear={selectedHistoryYear}
        activeCalendarYear={activeCalendarYear}
        activeCalendarMonth={activeCalendarMonth}
        onSelectYear={onSelectHistoryYear}
        onJumpToMonth={handleJumpToMonth}
      />

      <IntervalsCalendarSection
        calendar={calendar}
        availableYears={availableYears}
        loading={loading}
        onChangeMonth={(y, m) => {
          onSelectHistoryYear(y);
          onChangeMonth(y, m);
        }}
        onGoToday={onGoToday}
      />
    </div>
  );
}
