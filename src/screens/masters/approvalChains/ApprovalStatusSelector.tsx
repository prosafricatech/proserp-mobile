import React from 'react';
import type { ApprovalChainStatus } from '../../../api/modules/masters/approvalChains/services';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const t = dictionary.approvalChains;
const STATUSES: ApprovalChainStatus[] = ['all', 'Active', 'Inactive'];

type Props = {
  value: ApprovalChainStatus;
  onChange: (status: ApprovalChainStatus) => void;
};

// Port of live-repo masters/approvalChains/ApprovalStatusSelector.tsx.
export default function ApprovalStatusSelector({ value, onChange }: Props) {
  return (
    <SelectInput
      label={t.status}
      options={STATUSES.map((status) => ({ value: status, label: t.statuses[status] }))}
      value={value}
      onChange={(option) => onChange(option.value as ApprovalChainStatus)}
    />
  );
}
