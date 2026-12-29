// Port of live-repo utilities/constants/moduleSettings.ts: the module settings that forms read
// with useAuth().moduleSetting. The backend sends module and setting ids as numbers and
// moduleSetting compares them with ===, like web, so they stay numbers here.
export const MODULE_SETTINGS = {
  POS_DEFAULT_VAT_INCLUSIVE: { id: 1, module_id: 3 },
} as const;

export type ModuleSettingKey = { module_id: number | string; id: number | string };
