// Port of live-repo projectManagement/projectCategories/ProjectCategoriesSelector.tsx: pick one
// project category (web getAll, GET /project-categories). Web keeps the picked category in its
// own state; mobile is controlled by the caller's value (the category id).
import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { projectCategoriesApi } from '../../../api/modules/projectManagement/projectCategories/services';
import type { ProjectCategory } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import OptionPicker, { type PickerOption } from '../../../components/form/OptionPicker';
import { projectKeys } from '../projectQueries';

const t = dictionary.projectManagement.core.projectCategories;

const NO_CATEGORIES: ProjectCategory[] = [];

type Props = {
  value: number | null | undefined;
  onChange: (category: ProjectCategory | null) => void;
  // Web default label: "Project Category".
  label?: string;
  error?: string;
};

export default function ProjectCategoriesSelector({ value, onChange, label, error }: Props) {
  const { authOrganization } = useAuth();

  // ---------- options ----------
  // Web shares ['projectCategories'] with the categories list; mobile keeps its own key.
  const categoriesQuery = useQuery({
    queryKey: projectKeys.projectCategories.options(authOrganization?.organization.id),
    queryFn: () => projectCategoriesApi.all(),
  });
  const categories = categoriesQuery.data ?? NO_CATEGORIES;

  const options = useMemo<PickerOption[]>(
    () =>
      categories.map((category) => ({ value: String(category.id), label: category.name ?? '' })),
    [categories]
  );

  // WEB-QUIRK: getAll sends no page or limit, so only the backend's first page of categories is
  // offered. A saved category missing from it shows as empty, yet stays the form's value.
  const selected =
    value != null && options.some((option) => option.value === String(value))
      ? [String(value)]
      : [];

  return (
    <OptionPicker
      label={label ?? t.projectCategory}
      options={options}
      value={selected}
      clearable
      // Web shows a LinearProgress instead of the field while the categories load.
      loading={categoriesQuery.isPending}
      error={error}
      onChange={(values) =>
        onChange(categories.find((category) => String(category.id) === values[0]) ?? null)
      }
    />
  );
}
