// Port of live-repo projectManagement/projects/profile/deliverables/DeliverableGroupForm.jsx: add a
// deliverable group (top level or inside a group) or edit one, with its weight and position among
// the groups of its level.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import { deliverablesApi } from '../../../../../api/modules/projectManagement/deliverables/services';
import type {
  DeliverableGroup,
  DeliverableGroupPayload,
  Project,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { projectKeys } from '../../../projectQueries';
import {
  allocatedWeight,
  groupParentId,
  groupPositionOptions,
  isSameItem,
  positionChoices,
  positionIndexFor,
  sameLevel,
  type PositionOption,
} from '../../../shared/weights';
import { fieldText, weightSchema } from './deliverableFormHelpers';
import { PositionField, WeightField } from './DeliverableFormFields';

const t = dictionary.projectManagement.deliverables;
const gf = t.groupForm;
const sh = dictionary.projectManagement.core.shared;

type FormValues = {
  name: string;
  code: string;
  description: string;
  // The typed text; weightSchema turns it into a number.
  weighted_percentage?: string;
  position_index?: number | null;
};

// What the schema hands to the submit handler.
type SubmitValues = Omit<FormValues, 'weighted_percentage'> & {
  weighted_percentage: number | null;
};

// The fields a validation response may name that the form shows.
const FORM_FIELDS: (keyof FormValues)[] = ['name', 'code', 'description', 'weighted_percentage'];

type Props = {
  project: Pick<Project, 'id'>;
  // The project's group tree (web deliverable_groups): the Position options and the weights.
  deliverableGroups: DeliverableGroup[];
  // The group to edit (web deliverableGroup).
  group?: DeliverableGroup | null;
  // The group a new sub-group goes into (web parentGroup); none for a top-level group.
  parentGroup?: DeliverableGroup | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function DeliverableGroupForm({
  project,
  deliverableGroups,
  group = null,
  parentGroup = null,
  onClose,
  onNotice,
}: Props) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [errorMessage, setErrorMessage] = useState('');
  const [position, setPosition] = useState<PositionOption | null>(null);

  // ---------- The level's position options and weights (web toOptions, sameLevelGroups) ----------
  const sameLevelGroups = useMemo(
    () => sameLevel(groupPositionOptions(deliverableGroups), groupParentId(parentGroup, group)),
    [deliverableGroups, parentGroup, group]
  );
  const positionOptions = useMemo(
    () => positionChoices(sameLevelGroups, group),
    [sameLevelGroups, group]
  );
  // WEB-QUIRK: the edited group is left out of the level's total by position_index, not by id.
  const allocated = allocatedWeight(sameLevelGroups, (option) => isSameItem(option, group));

  const schema = useMemo(
    () =>
      yup.object({
        name: yup.string().required(gf.errors.nameRequired).typeError(gf.errors.nameRequired),
        weighted_percentage: weightSchema(allocated),
      }),
    [allocated]
  );

  // ---------- Form ----------
  // Typed by the field values (the shared field controls take Control<FormValues>); the submit
  // handler gets the schema's cast values (SubmitValues).
  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    // Web checks the weight as it changes (setValue … shouldValidate).
    mode: 'onChange',
    defaultValues: {
      name: group?.name || '',
      code: group?.code || '',
      description: group?.description || '',
      // WEB-QUIRK: web starts from `weighted_percentage || null`, so a 0 weight is saved as none.
      weighted_percentage: fieldText(group?.weighted_percentage || null),
      position_index: group ? group.position_index : null,
    },
  });

  // ---------- Save (web addDeliverableGroup / updateDeliverableGroup) ----------
  const saveMutation = useMutation({
    mutationFn: (payload: DeliverableGroupPayload) =>
      group
        ? deliverablesApi.updateGroup({ ...payload, id: group.id })
        : deliverablesApi.createGroup(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.deliverableGroups(organizationId, project.id),
      });
      onNotice(data?.message || t.mobile.groupSaved);
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if ((FORM_FIELDS as string[]).includes(field)) {
          setError(field as keyof FormValues, { message });
        }
      });
      setErrorMessage(getErrorMessage(error, t.mobile.saveFailed));
    },
  });

  // Web posts its whole form state.
  const submit = handleSubmit((formValues) => {
    const values = formValues as unknown as SubmitValues;
    saveMutation.mutate({
      project_id: project.id,
      id: group ? group.id : null,
      name: values.name,
      code: values.code,
      description: values.description,
      weighted_percentage: values.weighted_percentage,
      parent_group_id: parentGroup ? parentGroup.id : group?.parent_group_id,
      position_index: values.position_index,
    });
  });

  // Web: position_index = the picked option's position + 1 ("At the beginning" gives 1).
  const selectPosition = (option: PositionOption | null) => {
    setPosition(option);
    setValue('position_index', positionIndexFor(option), { shouldDirty: true });
  };

  return (
    <FormDialog
      title={group ? format(gf.titles.edit, { name: group.name }) : gf.titles.new}
      cancelLabel={sh.cancel}
      submitLabel={sh.submit}
      submitting={saveMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void submit()}
    >
      <TextField control={control} name="name" label={sh.name} />
      <TextField control={control} name="code" label={sh.code} />
      <WeightField control={control} name="weighted_percentage" label={sh.weightedPercentage} />
      <PositionField
        label={sh.position}
        options={positionOptions}
        value={position}
        onChange={selectPosition}
      />
      <TextField
        control={control}
        name="description"
        label={sh.description}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}
