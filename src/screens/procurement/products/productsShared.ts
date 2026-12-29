import { useQuery, type QueryClient } from '@tanstack/react-query';
import { measurementUnitsApi } from '../../../api/modules/masters/measurementUnits/services';
import { productsApi } from '../../../api/modules/procurement/products/services';
import { useAuth } from '../../../auth/AuthProvider';
import { procurementOptionsKey } from '../shared/useProcurementOptions';

type OrganizationId = number | string | undefined;

// Query keys for the Products screen. The list sits under 'list' so a list refresh never
// refetches the per-product secondary units or photos.
export const productKeys = {
  list: (organizationId: OrganizationId) => ['procurement', organizationId, 'products', 'list'],
  // Web 'productParams' (GET /product_params).
  params: (organizationId: OrganizationId) => ['procurement', organizationId, 'products', 'params'],
  // Web ['secondaryUnits', product.id].
  secondaryUnits: (organizationId: OrganizationId, productId: number) => [
    'procurement',
    organizationId,
    'products',
    'secondaryUnits',
    productId,
  ],
  // Web ['productPhotos', product.id].
  photos: (organizationId: OrganizationId, productId: number) => [
    'procurement',
    organizationId,
    'products',
    'photos',
    productId,
  ],
};

// Web ['allMeasurementUnits'] / ['measurementUnitsOptions']. It sits under the masters
// measurement units key, so the masters MeasurementUnitForm (quick add) refreshes it.
export const allMeasurementUnitsKey = (organizationId: OrganizationId) => [
  'masters',
  organizationId,
  'measurementUnits',
  'all',
];

export function useOrganizationId() {
  const { authOrganization } = useAuth();
  return authOrganization?.organization.id;
}

// Web ProductsProvider: brands, item_names, models and specifications for the free-text fields.
export function useProductParams() {
  const organizationId = useOrganizationId();
  return useQuery({
    queryKey: productKeys.params(organizationId),
    queryFn: productsApi.params,
  });
}

// Web measurementUnitServices.getAllMeasurementUnits (GET /masters/all_measurement_units).
export function useAllMeasurementUnits() {
  const organizationId = useOrganizationId();
  return useQuery({
    queryKey: allMeasurementUnitsKey(organizationId),
    queryFn: measurementUnitsApi.listAll,
  });
}

// Web unit option label: "Name (symbol)" unless the name is the symbol.
export const unitLabel = (unit: { name: string; symbol: string }) =>
  unit.name !== unit.symbol ? `${unit.name} (${unit.symbol})` : unit.name;

// After a product is created, updated, merged or deleted: refresh the Products list, the
// product pickers (web 'product_select_options') and, when asked, the free-text suggestions.
export function invalidateProducts(
  queryClient: QueryClient,
  organizationId: OrganizationId,
  { withParams = false }: { withParams?: boolean } = {}
) {
  void queryClient.invalidateQueries({ queryKey: productKeys.list(organizationId) });
  void queryClient.invalidateQueries({
    queryKey: procurementOptionsKey(organizationId, 'products'),
  });
  if (withParams) {
    void queryClient.invalidateQueries({ queryKey: productKeys.params(organizationId) });
  }
}
