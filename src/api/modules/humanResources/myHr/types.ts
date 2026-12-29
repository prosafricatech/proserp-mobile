import type { ProsRqPageRequest } from '../../../../components/list/ProsRqList/types';

// Shared by the My HR services. Each one ports a live-repo humanResourcesServices.myHr*
// function and its BFF route in src/app/api/humanResources/myHr/, which forward to the
// /me/* backend endpoints.

export type MyHrListParams = ProsRqPageRequest<Record<string, unknown>>;

export type MyHrPage<T> = {
  data: T[];
  current_page?: number;
  last_page?: number;
  per_page?: number;
  total?: number;
};
