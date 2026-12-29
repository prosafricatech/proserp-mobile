import dayjs from 'dayjs';
import React, { useState } from 'react';
import {
  publicHolidaysApi,
  type PublicHoliday,
} from '../../../api/modules/humanResources/publicHolidays/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import PublicHolidayActionTail from './PublicHolidayActionTail';
import PublicHolidayListItem from './PublicHolidayListItem';

const t = dictionary.hr.publicHolidays;

// Web YEAR_OPTIONS: next year and the three before it. The first option clears the filter.
const nextYear = dayjs().year() + 1;
const YEAR_OPTIONS: SelectOption[] = [
  { value: '', label: t.list.allYears },
  ...[0, 1, 2, 3].map((offset) => ({
    value: String(nextYear - offset),
    label: String(nextYear - offset),
  })),
];

type Filters = { year: string };
const emptyFilters: Filters = { year: '' };

// Web has no search box on this list.
export function PublicHolidays() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  return (
    <ProsRqList<PublicHoliday, Filters>
      title={t.title}
      searchable={false}
      queryKey={['humanResources', authOrganization?.organization.id, 'publicHolidays']}
      fetchPage={publicHolidaysApi.list}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<PublicHolidayActionTail />}
      toolbar={
        <SelectInput
          label={t.list.selectYear}
          options={YEAR_OPTIONS}
          value={filters.year}
          onChange={(option) => setFilters({ year: option.value })}
        />
      }
      renderItem={(publicHoliday) => <PublicHolidayListItem publicHoliday={publicHoliday} />}
      keyExtractor={(publicHoliday) => String(publicHoliday.id)}
      pageSize={10}
    />
  );
}
