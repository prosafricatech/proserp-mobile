// Port of live-repo bioProduction/productionUnits/ProductionUnits.tsx (ProductionUnitsContent on
// the shared BioMasterList): the production units list, searchable and paged (10 at a time) and
// filtered by farm, group and type, with the "add several" and "new" buttons for those who may
// create units. Those who may edit units tick rows to move them into a group, or out of any, from
// the bar that shows while units are ticked. The page gate is ProductionUnits.tsx.
//
// Web's filters sit in the list's toolbar; here the farm and type filters share a row above the
// group filter (group paths are long), and the move bar follows them.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { productionUnitsApi } from '../../../api/modules/bioProduction/productionUnits/services';
import type { BioProductionUnit, BioUnitType } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import { useBioFarmOptions, useBioUnitGroupOptions } from '../shared/bioReferenceQueries';
import { useBioAccess } from '../shared/useBioAccess';
import { unitGroupOptions } from '../shared/useUnitGroups';
import ProductionUnitActionTail from './ProductionUnitActionTail';
import ProductionUnitListItem from './ProductionUnitListItem';

const text = dictionary.bioProduction.productionUnits;
const masters = dictionary.masters.common;

const UNIT_TYPES: BioUnitType[] = ['pond', 'cage', 'tank', 'house', 'pen'];

// Web sends each filter only once it is chosen (note group_id, not unit_group_id).
type Filters = { farm_id?: number; group_id?: number; type?: BioUnitType };
const NO_FILTERS: Filters = {};

export default function ProductionUnitsContent() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const access = useBioAccess().master('productionUnits');
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // The ticked units, and the group to move them to.
  const [selected, setSelected] = useState<number[]>([]);
  const [moveTo, setMoveTo] = useState<number | ''>('');
  // The page shows the messages of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  // ---- Choices: every farm, and the groups of the chosen farm (of every farm until one is) ----
  const farmsQuery = useBioFarmOptions();
  const groupsQuery = useBioUnitGroupOptions(filters.farm_id ?? null, undefined, {
    allFarms: true,
  });
  const groupOptions = unitGroupOptions(groupsQuery.data);

  const toggle = (id: number) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));

  // ---- Move the ticked units into a group (null takes them out of any) ----
  const move = useMutation({
    mutationFn: (groupId: number | null) =>
      productionUnitsApi.moveToGroup({ unit_ids: selected, unit_group_id: groupId }),
    onSuccess: (data) => {
      setNotice(data?.message || masters.saved);
      setSelected([]);
      setMoveTo('');
      // Web refreshes the units and groups lists; mobile also the units saved on the device,
      // which carry their group's path.
      void queryClient.invalidateQueries({
        queryKey: bioKeys.productionUnits.all(organizationId),
      });
      void queryClient.invalidateQueries({ queryKey: bioKeys.unitGroups.list(organizationId) });
    },
    onError: (error) => setNotice(getErrorMessage(error, masters.failed)),
  });

  const toolbar = (
    <View style={styles.toolbar}>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <BioSelect
            label={text.labels.farm}
            loading={farmsQuery.isLoading}
            options={(farmsQuery.data ?? []).map((farm) => ({ value: farm.id, label: farm.name }))}
            value={filters.farm_id ?? ''}
            // A new farm clears the group, which belonged to the farm before.
            onChange={(value) =>
              setFilters((current) => ({
                ...current,
                farm_id: value === '' ? undefined : Number(value),
                group_id: undefined,
              }))
            }
          />
        </View>
        <View style={styles.flex}>
          <BioSelect
            label={text.labels.type}
            options={UNIT_TYPES.map((type) => ({ value: type, label: text.types[type] }))}
            value={filters.type ?? ''}
            onChange={(value) =>
              setFilters((current) => ({
                ...current,
                type: value === '' ? undefined : (value as BioUnitType),
              }))
            }
          />
        </View>
      </View>
      <BioSelect
        label={text.labels.group}
        loading={groupsQuery.isLoading}
        options={groupOptions}
        value={filters.group_id ?? ''}
        onChange={(value) =>
          setFilters((current) => ({
            ...current,
            group_id: value === '' ? undefined : Number(value),
          }))
        }
      />

      {selected.length > 0 && access.edit ? (
        <View
          style={[styles.moveBar, { borderColor: palette.info, backgroundColor: palette.paper }]}
        >
          <View style={styles.moveHeader}>
            <Text style={[styles.moveCount, { color: palette.textPrimary }]}>
              {format(text.move.selected, { count: selected.length })}
            </Text>
            <Button compact onPress={() => setSelected([])}>
              {text.move.clear}
            </Button>
          </View>
          <BioSelect
            label={text.move.toGroup}
            options={groupOptions}
            value={moveTo}
            onChange={(value) => setMoveTo(value === '' ? '' : Number(value))}
          />
          <View style={styles.moveActions}>
            <Button
              mode="contained"
              disabled={!moveTo || move.isPending}
              onPress={() => move.mutate(Number(moveTo))}
            >
              {text.move.apply}
            </Button>
            <Button mode="outlined" disabled={move.isPending} onPress={() => move.mutate(null)}>
              {text.move.remove}
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ProsRqList<BioProductionUnit, Filters>
        title={text.pageTitle}
        queryKey={bioKeys.productionUnits.list(organizationId)}
        fetchPage={productionUnitsApi.list}
        filters={filters}
        emptyFilters={NO_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        searchPlaceholder={text.searchPlaceholder}
        toolbar={toolbar}
        actionTail={<ProductionUnitActionTail onNotice={setNotice} />}
        renderItem={(unit) => (
          <ProductionUnitListItem
            unit={unit}
            selected={selected.includes(unit.id)}
            onToggle={access.edit ? () => toggle(unit.id) : undefined}
            onNotice={setNotice}
          />
        )}
        keyExtractor={(unit) => String(unit.id)}
      />

      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { gap: 8 },
  pair: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  moveBar: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  moveHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  moveCount: { fontFamily: fonts.semiBold, flexShrink: 1 },
  moveActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
