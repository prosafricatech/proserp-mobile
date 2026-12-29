// Port of live-repo fuelStation/Stations/StationForm.tsx: a new or an edited fuel station. The
// station's name, address, users and collection accounts sit above three tabs (Shifts, Cashiers,
// Fuel Pumps), each a list of rows. Web opens it in a Dialog that goes full screen below lg (every
// phone) with Cancel, Previous, Next and, on the last tab, Submit at the bottom. Web's
// ProductsSelectProvider and LedgerSelectProvider become the pickers' own queries.
//
// Mobile: a save that fails on a row of another tab opens that tab (web stays on Fuel Pumps and
// shows nothing there), and the tab chips with errors carry an alert icon.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Icon } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import { stationsApi } from '../../../../api/modules/fuelStations/stations/services';
import type { FuelStation, FuelStationPayload } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import TextField from '../../../../components/form/TextField';
import UsersSelector from '../../../../components/form/UsersSelector';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { fuelKeys } from '../../fuelQueries';
import StationCashiersTab from './StationCashiersTab';
import StationFuelPumpsTab from './StationFuelPumpsTab';
import StationShiftsTab from './StationShiftsTab';
import {
  formErrorPath,
  LAST_TAB,
  STATION_TABS,
  stationFormDefaults,
  stationPayload,
  stationSchema,
  tabToShow,
  type StationFormValues,
} from './stationFormModel';
import { knownOptions, StationLedgersField } from './stationFormParts';

const t = dictionary.fuelStations.stations;
const common = dictionary.masters.common;

type Props = {
  /** The station to edit, as the list holds it (web passes the list's copy too). */
  station?: FuelStation | null;
  onClose: () => void;
  /** The success message; the opener shows it once the form has closed. */
  onSaved: (message: string) => void;
};

export default function StationForm({ station, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<StationFormValues>({
    resolver: yupResolver(stationSchema) as never,
    defaultValues: stationFormDefaults(station),
  });

  const shifts = useFieldArray({ control, name: 'shifts' });
  const cashiers = useFieldArray({ control, name: 'cashiers' });
  const fuelPumps = useFieldArray({ control, name: 'fuel_pumps' });

  // Labels for what the station already holds, shown while the pickers' lists load.
  const known = useMemo(
    () => ({
      ledgers: knownOptions([
        ...(station?.collection_ledgers ?? []),
        ...(station?.cashiers ?? []).flatMap((cashier) => cashier.ledgers ?? []),
      ]),
      products: knownOptions([
        ...(station?.products ?? []),
        ...(station?.fuel_pumps ?? []).map((pump) => pump.product),
      ]),
      tanks: knownOptions([
        ...(station?.tanks ?? []),
        ...(station?.fuel_pumps ?? []).map((pump) => pump.tank),
      ]),
    }),
    [station]
  );

  // ---------- Save (web addStation / editStation) ----------
  const saveStation = useMutation({
    mutationFn: (payload: FuelStationPayload) =>
      station ? stationsApi.update({ ...payload, id: station.id }) : stationsApi.add(payload),
    onSuccess: (data) => {
      // Web ['stations']. The station pickers hold the whole station (teams, cashiers, pumps).
      void queryClient.invalidateQueries({ queryKey: fuelKeys.stations.list(organizationId) });
      void queryClient.invalidateQueries({ queryKey: fuelKeys.userStations(organizationId) });
      onSaved(data?.message || (station ? t.messages.updated : t.messages.created));
      onClose();
    },
    onError: (error) => {
      const fieldErrors = getFieldErrors(error);
      Object.entries(fieldErrors).forEach(([field, message]) =>
        setError(formErrorPath(field) as Path<StationFormValues>, { type: 'server', message })
      );
      setActiveTab((tab) => tabToShow(tab, Object.keys(fieldErrors)));
      setErrorMessage(getErrorMessage(error, common.failed));
    },
  });

  const submit = handleSubmit(
    (values) => saveStation.mutate(stationPayload(values, station?.id)),
    (invalid) => setActiveTab((tab) => tabToShow(tab, Object.keys(invalid)))
  );

  const saving = saveStation.isPending;

  return (
    <FullScreenDialog
      title={station ? format(t.titles.edit, { name: station.name }) : t.titles.new}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!saving}
      notice={errorMessage}
      onNoticeDismiss={() => setErrorMessage('')}
      footer={
        <>
          <Button onPress={onClose} disabled={saving}>
            {t.buttons.cancel}
          </Button>
          {activeTab > 0 ? (
            <Button
              mode="outlined"
              icon="chevron-left"
              onPress={() => setActiveTab((tab) => tab - 1)}
            >
              {t.buttons.previous}
            </Button>
          ) : null}
          {activeTab < LAST_TAB ? (
            <Button
              mode="outlined"
              icon="chevron-right"
              contentStyle={styles.iconAfter}
              onPress={() => setActiveTab((tab) => tab + 1)}
            >
              {t.buttons.next}
            </Button>
          ) : (
            <Button
              mode="contained"
              loading={saving}
              disabled={saving}
              onPress={() => void submit()}
            >
              {t.buttons.submit}
            </Button>
          )}
        </>
      }
    >
      {/* ---------- The station ---------- */}
      <View>
        <TextField control={control} name="name" label={t.labels.stationName} />
        <TextField control={control} name="address" label={t.labels.address} />
        <View style={styles.field}>
          <Controller
            control={control}
            name="users"
            render={({ field, fieldState }) => (
              <UsersSelector
                multiple
                label={t.labels.users}
                value={field.value ?? []}
                error={fieldState.error?.message}
                onChange={(users) =>
                  field.onChange(users.map((user) => ({ id: Number(user.id), name: user.name })))
                }
              />
            )}
          />
        </View>
        <StationLedgersField
          control={control}
          setValue={setValue}
          name="collection_ledger_ids"
          label={t.labels.collectionAccounts}
          known={known.ledgers}
        />
      </View>

      {/* ---------- Tabs ---------- */}
      <View style={styles.tabs} accessibilityRole="tablist">
        {STATION_TABS.map((tab, index) => {
          const selected = index === activeTab;
          const hasErrors = !!errors[tab.field];
          return (
            <Chip
              key={tab.key}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setActiveTab(index)}
              icon={
                hasErrors
                  ? ({ size }) => (
                      <Icon
                        source="alert-circle"
                        size={size}
                        color={selected ? palette.primaryContrast : palette.error}
                      />
                    )
                  : undefined
              }
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {t.tabs[tab.key]}
            </Chip>
          );
        })}
      </View>

      {activeTab === 0 ? (
        <StationShiftsTab
          control={control}
          setValue={setValue}
          shifts={shifts}
          error={errors.shifts}
        />
      ) : null}
      {activeTab === 1 ? (
        <StationCashiersTab
          control={control}
          setValue={setValue}
          cashiers={cashiers}
          error={errors.cashiers}
          knownLedgers={known.ledgers}
        />
      ) : null}
      {activeTab === 2 ? (
        <StationFuelPumpsTab
          control={control}
          setValue={setValue}
          fuelPumps={fuelPumps}
          error={errors.fuel_pumps}
          knownProducts={known.products}
          knownTanks={known.tanks}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 12 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Web's Next button has its arrow after the label (endIcon).
  iconAfter: { flexDirection: 'row-reverse' },
});
