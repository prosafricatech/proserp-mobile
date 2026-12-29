// Port of live-repo bioProduction/useSpeciesProducts.ts: the products a species yields, for the
// harvest and produce pickers to offer. Undefined when the template lists none (any product may
// be picked); the server holds the same rule.

import { useQuery } from '@tanstack/react-query';
import { speciesTemplatesApi } from '../../../api/modules/bioProduction/speciesTemplates/services';
import { useAuth } from '../../../auth/AuthProvider';
import { bioKeys } from '../bioQueries';

export const useSpeciesProducts = (templateId?: number | null) => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // Web keys this ['bioSpeciesTemplate', id, 'products']; it is the same request as the
  // template's detail, so mobile shares speciesTemplates.detail.
  const { data } = useQuery({
    queryKey: bioKeys.speciesTemplates.detail(organizationId, templateId ?? null),
    queryFn: () => speciesTemplatesApi.get(Number(templateId)),
    enabled: organizationId != null && !!templateId,
  });

  return data?.products?.length ? data.products : undefined;
};
