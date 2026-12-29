// Port of live-repo projectManagement/projects/profile/wbs/WBSForm.jsx: create a timeline
// activity (at the top level or under another activity) or edit one.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import type {
  TimelineActivity,
  TimelineActivityPayload,
} from '../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { projectKeys } from '../../../projectQueries';
import {
  activityParentId,
  activityPositionOptions,
  allocatedWeight,
  isSameItem,
  positionChoices,
  positionIndexFor,
  sameLevel,
  totalWeightError,
  type PositionOption,
} from '../../../shared/weights';
import { useProjectProfile } from '../ProjectProfileProvider';
import ClearableSelect from './ClearableSelect';
import PercentField, { sanitizedNumber } from './PercentField';

const t = dictionary.projectManagement.wbs.forms.wbs;
const sh = dictionary.projectManagement.core.shared;
const m = dictionary.projectManagement.wbs.mobile;
const common = dictionary.masters.common;

// Web useForm context: the weight the activity's siblings already hold.
type FormContext = { allocated?: number };

const schema = yup.object({
  name: yup.string().required(t.errors.nameRequired).typeError(t.errors.nameRequired),
  weighted_percentage: yup
    .number()
    .required(t.errors.weightRequired)
    .typeError(t.errors.weightRequired)
    .test('greater-than-zero', sh.weightGreaterThanZero, function (value) {
      // Check if value is a valid number (web isNaN(value)).
      if (Number.isNaN(Number(value))) {
        return this.createError({ message: sh.weightValidNumber });
      }
      // Reject 0 and negative numbers.
      if (Number(value) <= 0) {
        return this.createError({ message: sh.weightGreaterThanZero });
      }
      return true;
    })
    .max(100, sh.weightMax)
    .test('check-total', '', function (value) {
      const { allocated } = (this.options.context ?? {}) as FormContext;
      if (allocated === undefined) return true;
      const error = totalWeightError(allocated, value);
      return error ? this.createError({ message: error }) : true;
    }),
});

// Web posts its whole form state.
type FormValues = {
  project_id: number;
  id: number | null;
  name: string | null;
  code?: string | null;
  description?: string | null;
  weighted_percentage: number | null | undefined;
  parent_id: number | null | undefined;
  position_index: number | null | undefined;
};

const positionKey = (option: PositionOption) =>
  option.id === null ? 'beginning' : String(option.id);

type Props = {
  // The activity to edit (web timelineActivity).
  timelineActivity?: TimelineActivity | null;
  // The activity a new sub-activity goes under (web parentActivity).
  parentActivity?: TimelineActivity | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Rendered in the screen tree next to the button that opens it (it returns a FormDialog), so it
// may read the profile context; only its children render in the Portal.
export default function WbsForm({
  timelineActivity = null,
  parentActivity = null,
  onClose,
  onNotice,
}: Props) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { project, timelineActivities } = useProjectProfile();
  // Web's Position Autocomplete has no default value, even when editing.
  const [position, setPosition] = useState<PositionOption | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- Position and weight (siblings on the same level) ----------
  const sameLevelActivities = sameLevel(
    activityPositionOptions(timelineActivities),
    activityParentId(parentActivity, timelineActivity)
  );
  const positionOptions = positionChoices(sameLevelActivities, timelineActivity);
  const allocated = allocatedWeight(sameLevelActivities, (option) =>
    isSameItem(option, timelineActivity)
  );

  // ---------- Form ----------
  const {
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues, FormContext>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues, FormContext>,
    defaultValues: {
      project_id: project.id,
      id: timelineActivity ? timelineActivity.id : null,
      name: timelineActivity ? timelineActivity.name : null,
      code: timelineActivity ? timelineActivity.code : null,
      description: timelineActivity ? timelineActivity.description : null,
      weighted_percentage: timelineActivity ? timelineActivity.weighted_percentage : null,
      parent_id: parentActivity ? parentActivity.id : timelineActivity?.parent_id,
      position_index: timelineActivity ? timelineActivity.position_index : null,
    },
    context: { allocated },
  });

  // ---------- Save (add / update) ----------
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      timelineActivity
        ? wbsApi.updateActivity({
            ...(values as unknown as TimelineActivityPayload),
            id: timelineActivity.id,
          })
        : wbsApi.createActivity(values as unknown as TimelineActivityPayload),
    onSuccess: (data) => {
      // Web invalidates ['projectTimelineActivities'] (every project); this project's is enough.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.timelineActivities(organizationId, project.id),
      });
      onNotice(data?.message || (timelineActivity ? common.saved : common.created));
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { type: 'server', message })
      );
      setErrorMessage(getErrorMessage(error, m.somethingWentWrong));
    },
  });

  // Web onSubmit: save, or ask to resolve the errors first.
  const onSubmit = (values: FormValues) => {
    if (Object.keys(errors).length === 0) {
      mutation.mutate(values);
    } else {
      setErrorMessage(sh.resolveErrors);
    }
  };

  const title = timelineActivity
    ? format(t.titles.edit, { name: timelineActivity.name })
    : parentActivity
      ? format(t.titles.newSub, { name: parentActivity.name })
      : t.titles.new;

  return (
    <FormDialog
      title={title}
      cancelLabel={sh.cancel}
      submitLabel={sh.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit(onSubmit)()}
    >
      <TextField control={control} name="name" label={sh.name} />
      <TextField control={control} name="code" label={sh.code} />
      <PercentField
        label={sh.weightedPercentage}
        defaultValue={timelineActivity?.weighted_percentage}
        error={errors.weighted_percentage?.message}
        onChangeText={(text) =>
          setValue('weighted_percentage', text ? sanitizedNumber(text) : 0, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />
      <ClearableSelect
        label={sh.position}
        options={positionOptions.map((option) => ({
          value: positionKey(option),
          label: option.name,
        }))}
        value={position ? positionKey(position) : ''}
        error={errors.position_index?.message}
        onChange={(picked) => {
          const option = picked
            ? (positionOptions.find((item) => positionKey(item) === picked.value) ?? null)
            : null;
          setPosition(option);
          setValue('position_index', positionIndexFor(option), {
            shouldValidate: true,
            shouldDirty: true,
          });
        }}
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
