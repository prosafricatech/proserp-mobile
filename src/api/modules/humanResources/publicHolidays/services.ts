import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type PublicHoliday = {
  id: number;
  name: string;
  date: string; // YYYY-MM-DD
  is_paid: boolean;
};

export type PublicHolidayPayload = Omit<PublicHoliday, 'id'> & { id?: number };

// Web: humanResourcesServices.publicHolidaysLIst/add/update/delete → /api/humanResources/
// publicHolidays/* BFF routes, which forward to the backend /public-holidays resource.
// There is no show endpoint; web edits the list row as it is.
export const publicHolidaysApi = {
  async list(params: { page: number; limit: number; keyword?: string; year?: string }) {
    const { data } = await api.get<PageResult<PublicHoliday>>('/public-holidays', { params });
    return data;
  },
  async create(values: PublicHolidayPayload) {
    const { data } = await api.post('/public-holidays', values);
    return data;
  },
  async update(values: PublicHolidayPayload & { id: number }) {
    const { data } = await api.put(`/public-holidays/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete(`/public-holidays/${id}`);
    return data;
  },
};
