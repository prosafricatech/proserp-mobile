import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { outletsApi } from '../../../api/modules/pos/outlets/services';
import type { ProjectOption } from '../../../api/modules/pos/outlets/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import OptionPicker, { type PickerOption } from '../../../components/form/OptionPicker';
import { outletKeys } from './outletQueries';

const common = dictionary.masters.common;

type Props = {
  label: string;
  defaultValue?: ProjectOption | null;
  onChange: (project: ProjectOption | null) => void;
  error?: string;
};

// Port of live-repo projectManagement/projects/ProjectSelector.tsx as the outlet form uses it:
// a debounced server search of GET /projects (20 matches), the chosen project listed first.
// Mobile convention: the search starts after two characters (web also lists projects at once).
export default function OutletProjectSelector({
  label,
  defaultValue = null,
  onChange,
  error,
}: Props) {
  const { authOrganization } = useAuth();
  const [selected, setSelected] = useState<ProjectOption | null>(defaultValue);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => clearTimeout(timeout);
  }, [keyword]);

  const projectsQuery = useQuery({
    queryKey: outletKeys.projectOptions(authOrganization?.organization.id, debouncedKeyword),
    queryFn: () => outletsApi.projectOptions(debouncedKeyword),
    enabled: debouncedKeyword.length >= 2,
  });

  const matches = projectsQuery.data ?? [];
  const projects = selected
    ? [selected, ...matches.filter((project) => project.id !== selected.id)]
    : matches;
  const options: PickerOption[] = projects.map((project) => ({
    value: String(project.id),
    label: project.name,
  }));

  return (
    <OptionPicker
      label={label}
      options={options}
      value={selected ? [String(selected.id)] : []}
      clearable
      error={error}
      onSearchChange={setKeyword}
      emptyText={
        debouncedKeyword.length < 2
          ? common.typeMore
          : projectsQuery.isFetching
            ? common.loading
            : common.noResults
      }
      onChange={(values) => {
        const project = values.length
          ? (projects.find((candidate) => String(candidate.id) === values[0]) ?? null)
          : null;
        setSelected(project);
        onChange(project);
      }}
    />
  );
}
