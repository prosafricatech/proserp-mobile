import { api } from '../../../client';
import type { MeasurementUnit, PageResult } from '../types';

export const measurementUnitsApi = {
  // Web: measurementUnitServices.getList → /api/masters/measurement_units →
  // GET /masters/measurement_units.
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<MeasurementUnit>>('/masters/measurement_units', {
      params,
    });
    return data;
  },

  // Web: measurementUnitServices.getAllMeasurementUnits →
  // /api/masters/measurement_units/all_measurement_units → GET /masters/all_measurement_units.
  async listAll() {
    const { data } = await api.get<MeasurementUnit[]>('/masters/all_measurement_units');
    return data;
  },

  // The backend answers { message, measurementUnit }; web MeasurementUnitForm hands that to
  // addNewUnit so the calling product form can select the new unit.
  // Web: measurementUnitServices.add → /api/masters/measurement_units/add →
  // POST /masters/measurement_units.
  async create(values: Omit<MeasurementUnit, 'id'>) {
    const { data } = await api.post<{ message?: string; measurementUnit?: MeasurementUnit }>(
      '/masters/measurement_units',
      values
    );
    return data;
  },

  // Web: measurementUnitServices.update → /api/masters/measurement_units/{id}/update →
  // PUT /masters/measurement_units/{id}.
  async update(values: MeasurementUnit) {
    const { data } = await api.put(`/masters/measurement_units/${values.id}`, values);
    return data;
  },

  // Web: measurementUnitServices.delete → /api/masters/measurement_units/{id}/delete →
  // DELETE /masters/measurement_units/{id}.
  async remove(id: string | number) {
    const { data } = await api.delete(`/masters/measurement_units/${id}`);
    return data;
  },
};
