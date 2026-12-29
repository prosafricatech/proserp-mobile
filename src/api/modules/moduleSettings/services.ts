import { api } from '../../client';

// One configurable setting of a subscribed module (authOrganization active_subscriptions →
// modules → settings), as live-repo sharedComponents/ModuleSettings.tsx reads it.
export type ModuleSetting = {
  id: number;
  name: string;
  description: string;
  data_type: 'boolean' | 'text' | 'integer' | 'string' | 'double';
  value: unknown;
};

export type SettingsModule = {
  id: number | string;
  name: string;
  settings?: ModuleSetting[];
};

export type UpdatedSetting = { module_setting_id: number; value: unknown };

// Port of live-repo sharedComponents/moduleSettingsServices.js.
export const moduleSettingsApi = {
  // Web: moduleSettingsServices.updateSettings → /api/sharedComponents/moduleSettings →
  // POST /module-settings (body { settings: [{ module_setting_id, value }] }).
  async update(body: { settings: UpdatedSetting[] }) {
    const { data } = await api.post<{ message?: string }>('/module-settings', body);
    return data;
  },
};
