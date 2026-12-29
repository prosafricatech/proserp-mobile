import { useState } from 'react';
import { useStakeholderOptionsQuery } from '../../../screens/masters/stakeholders/stakeholderQueries';
import type { PickerFieldOption } from './PickerField';

// The stakeholder step BillPicker and InvoicePicker share (web keeps it as stakeholderId +
// stakeholderValue state in each picker).

export type PickerParty = { id: number; name: string };

// The known stakeholder (the selected ledger's) wins and is followed whenever its id changes;
// a cleared one keeps the last party, like web's effect that only copies a truthy stakeholder.
// Without one, the picker starts from the value's own stakeholder.
export function usePickerStakeholder(
  stakeholder: PickerParty | null,
  valueStakeholder: PickerParty | null | undefined
) {
  const [party, setParty] = useState<PickerParty | null>(
    stakeholder ??
      (valueStakeholder ? { id: valueStakeholder.id, name: valueStakeholder.name } : null)
  );
  const [followedId, setFollowedId] = useState<number | null>(stakeholder?.id ?? null);

  // Adjust state while rendering (no setState in an effect).
  if ((stakeholder?.id ?? null) !== followedId) {
    setFollowedId(stakeholder?.id ?? null);
    if (stakeholder) setParty(stakeholder);
  }

  return [party, setParty] as const;
}

// Web stakeholderServices.getSelectOptions(type): GET /stakeholders?type=suppliers|customers,
// only asked for when the caller does not lock the stakeholder.
export function usePickerParties(type: 'suppliers' | 'customers', enabled: boolean) {
  const query = useStakeholderOptionsQuery(type, { enabled });

  const parties: PickerParty[] = (query.data ?? []).map((stakeholder) => ({
    id: Number(stakeholder.id),
    name: stakeholder.name,
  }));
  const options: PickerFieldOption[] = parties.map((party) => ({
    key: String(party.id),
    label: party.name,
  }));

  return { parties, options, isFetching: query.isFetching };
}
