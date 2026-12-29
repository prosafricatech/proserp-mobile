// Port of live-repo bioProduction/useFarmCategories.ts: the product categories a farm uses for
// inputs and for outputs, read from the farm so the pickers on a batch only offer what belongs
// there. The server holds the same rule, so this only saves a wrong pick.

import { useQuery } from '@tanstack/react-query';
import { farmsApi } from '../../../api/modules/bioProduction/farms/services';
import { useAuth } from '../../../auth/AuthProvider';
import { bioKeys } from '../bioQueries';

/** The ids to offer in a product picker: the farm's chosen categories, or null (any product). */
export const categoryIds = (categories?: { id: number }[] | null): number[] | null =>
  categories?.length ? categories.map((category) => category.id) : null;

export const useFarmCategories = (farmId?: number | null) => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const { data } = useQuery({
    queryKey: bioKeys.farms.detail(organizationId, farmId ?? null),
    queryFn: () => farmsApi.get(Number(farmId)),
    enabled: organizationId != null && !!farmId,
  });

  return {
    input: categoryIds(data?.input_categories),
    output: categoryIds(data?.output_categories),
  };
};

/**
 * The input categories to offer where no single farm applies (a species template is used by
 * every farm): the categories the farms use for inputs, or null (any product) as soon as one
 * farm has chosen none, since that farm is not restricted.
 */
export const useAllFarmInputCategories = () => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const { data } = useQuery({
    queryKey: bioKeys.farms.inputCategories(organizationId),
    queryFn: () => farmsApi.list({ limit: 500 }),
    enabled: organizationId != null,
  });

  const farms = (data?.data ?? []).filter((farm) => farm.status !== 'inactive');
  if (!data || farms.length === 0 || farms.some((farm) => !farm.input_categories?.length)) {
    return null;
  }

  return Array.from(
    new Set(farms.flatMap((farm) => (farm.input_categories ?? []).map((category) => category.id)))
  );
};
