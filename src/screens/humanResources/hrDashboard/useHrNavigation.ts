import { useCallback } from 'react';
import { navigationRef } from '../../../navigation/navigationRef';

// Web router.push to /humanResources/employees and /humanResources/employees/{id} from the HR
// dashboard and org chart. Uses the root navigation ref so it also works inside Paper Portals
// (e.g. the org chart's full-screen view), which have no navigation context.
// Callers still treat both links as optional (web hides a link when it can't navigate).
export function useHrNavigation(): {
  openEmployees?: () => void;
  openEmployee?: (id: number) => void;
} {
  const openEmployees = useCallback(() => {
    if (navigationRef.isReady()) navigationRef.navigate('App', { screen: 'Employees' });
  }, []);
  const openEmployee = useCallback((id: number) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('App', { screen: 'EmployeeProfile', params: { id } });
    }
  }, []);
  return { openEmployees, openEmployee };
}
