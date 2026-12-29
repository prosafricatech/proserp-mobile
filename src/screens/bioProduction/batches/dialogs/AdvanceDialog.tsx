// Port of live-repo bioProduction/batches/dialogs/AdvanceDialog.tsx: closes the current stage
// and moves the batch into the next one, optionally to another unit in the same step. When the
// batch's unit is not set up for the next stage, choosing another unit is required.

import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import { speciesTemplatesApi } from '../../../../api/modules/bioProduction/speciesTemplates/services';
import { useAuth } from '../../../../auth/AuthProvider';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { bioKeys } from '../../bioQueries';
import { FormNumber } from '../../shared/NumberField';
import { animalText } from '../../shared/animalText';
import { useBioFarmUnits } from '../../shared/bioReferenceQueries';
import { nowStamp } from '../../shared/dateTime';
import { unitSuits } from '../../shared/unitSuitability';
import { toGrams, withUnit } from '../../shared/weightUnit';
import ActionDialog, {
  FormDate,
  HintRow,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';
import UnitChoice from './UnitChoice';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.advance;

type FormValues = {
  date: string;
  production_unit_id: number | '';
  average_weight_g: string;
  quantity: string;
  remarks: string;
};

const isEmpty = (value: unknown) => value == null || value === '';

export default function AdvanceDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const animals = batch.species_template?.count_label;
  const unit = batch.species_template?.weight_unit;

  const schema = yup.object({
    date: yup.string().required(text.validation.dateRequired),
    production_unit_id: yup
      .number()
      .transform((value, original) => (original === '' ? null : value))
      .nullable(),
    average_weight_g: yup
      .number()
      .transform((value, original) => (original === '' || original == null ? null : value))
      .nullable()
      .moreThan(0, text.validation.numberInvalid)
      .typeError(text.validation.numberInvalid),
    // How many made it to the next stage; empty means all of them.
    quantity: yup
      .number()
      .transform((value, original) => (original === '' || original == null ? null : value))
      .nullable()
      .integer(text.validation.numberInvalid)
      .min(1, dialog.carriedMin)
      .max(
        batch.current_quantity,
        format(dialog.carriedMax, { count: batch.current_quantity.toLocaleString() })
      )
      .typeError(text.validation.numberInvalid),
    remarks: yup.string().nullable(),
  });

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      date: nowStamp(),
      production_unit_id: '',
      average_weight_g: '',
      quantity: '',
      remarks: '',
    },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.advanceStage, {
    onDone: onClose,
    onNotice,
    onFieldErrors: showFieldErrors(setError),
  });

  // The stage the batch moves into, and whether its unit suits it: if not, the batch has to move
  // to a unit that does.
  const { data: template } = useQuery({
    queryKey: bioKeys.speciesTemplates.detail(organizationId, batch.species_template_id),
    queryFn: () => speciesTemplatesApi.get(batch.species_template_id),
    enabled: organizationId != null,
  });
  const { data: units } = useBioFarmUnits(batch.farm_id);

  const nextStage = [...(template?.stages ?? [])]
    .sort((x, y) => (x.sequence ?? 0) - (y.sequence ?? 0))
    .find((stage) => (stage.sequence ?? 0) > (batch.current_stage?.sequence ?? 0));
  const currentUnit = units?.find((item) => item.id === batch.production_unit_id);
  const mustMove =
    !!nextStage && !unitSuits(currentUnit, batch.species_template_id, nextStage.name);

  const chosenUnit = useWatch({ control, name: 'production_unit_id' });
  const carried = useWatch({ control, name: 'quantity' });
  const left =
    carried === '' || carried == null || Number.isNaN(Number(carried))
      ? 0
      : batch.current_quantity - Number(carried);

  return (
    <ActionDialog
      title={dialog.title}
      help={dialog.help}
      loading={isPending}
      disableSubmit={mustMove && !chosenUnit}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({
          id: batch.id,
          date: data.date,
          production_unit_id: isEmpty(data.production_unit_id)
            ? null
            : Number(data.production_unit_id),
          quantity: isEmpty(data.quantity) ? undefined : Number(data.quantity),
          average_weight_g: isEmpty(data.average_weight_g)
            ? null
            : toGrams(Number(data.average_weight_g), unit),
          remarks: data.remarks,
        })
      )}
    >
      <FormDate control={control} name="date" label={text.labels.date} minDate={batch.start_date} />

      <FormNumber
        control={control}
        name="average_weight_g"
        label={withUnit(dialog.closingWeight, unit)}
      />

      <HintRow
        hint={format(animalText(dialog.carriedHelp, animals), {
          count: batch.current_quantity.toLocaleString(),
        })}
      >
        <FormNumber
          control={control}
          name="quantity"
          label={animalText(dialog.carried, animals)}
          integer
          helperText={
            left > 0
              ? format(animalText(dialog.carriedLoss, animals), {
                  count: left.toLocaleString(),
                  stage: batch.current_stage?.name ?? '',
                })
              : undefined
          }
        />
      </HintRow>

      <Controller
        name="production_unit_id"
        control={control}
        render={({ field }) => (
          <UnitChoice
            batch={batch}
            label={mustMove ? dialog.requiredUnit : dialog.optionalUnit}
            stageName={nextStage?.name}
            helperText={
              mustMove
                ? format(dialog.mustMove, {
                    unit: currentUnit?.name ?? '',
                    stage: nextStage?.name ?? '',
                  })
                : undefined
            }
            error={mustMove && !chosenUnit}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />

      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}
