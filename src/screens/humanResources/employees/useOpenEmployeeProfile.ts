import { navigationRef } from '../../../navigation/navigationRef';

// Web router.push(`/humanResources/employees/${id}`) from payroll screens. Goes through the root
// navigation ref because payroll dialogs render inside Paper Portals, which have no navigation
// context. Dialogs pass `beforeOpen` to close themselves first (web's page change unmounts them;
// a Portal modal would otherwise stay on top of the profile).
export function useOpenEmployeeProfile() {
  return (id: number | null | undefined, beforeOpen?: () => void) => {
    if (!id || !navigationRef.isReady()) return;
    beforeOpen?.();
    navigationRef.navigate('App', { screen: 'EmployeeProfile', params: { id } });
  };
}
