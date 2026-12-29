// Port of live-repo assetBookings/AssetDetailSelector.tsx: a bookable asset, picked from
// GET /asset-bookings/asset-options (every bookable asset, or only a cost center's) and labelled
// "code — identification (or the product's item name)". Web's Autocomplete becomes PickerField:
// a searchable list with web's clear button. The selection is the owner's (web keeps a copy that
// follows its defaultValue).

import React, { useMemo } from 'react';
import { getErrorMessage } from '../../api/client';
import type { BookableAssetDetail } from '../../api/modules/assets/types';
import PickerField from '../../components/form/pickers/PickerField';
import { dictionary } from '../../i18n';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import { useBookingAssetOptions } from './assetBookingQueries';
import { assetOptionLabel } from './bookingCalendarModel';

const NO_ASSETS: BookableAssetDetail[] = [];

type Props = {
  label: string;
  /** The picked asset (web defaultValue, then its own state). */
  value: BookableAssetDetail | null;
  /** The whole asset, or null when cleared (web onChange). */
  onChange: (asset: BookableAssetDetail | null) => void;
  /** Web frontError. */
  error?: string;
  /** Only the assets assigned to this cost center (web costCenterId). */
  costCenterId?: number | null;
  disabled?: boolean;
};

export default function AssetDetailSelector({
  label,
  value,
  onChange,
  error,
  costCenterId = null,
  disabled = false,
}: Props) {
  // ---------- query ----------
  const assetsQuery = useBookingAssetOptions(costCenterId);
  const assets = assetsQuery.data ?? NO_ASSETS;

  const options = useMemo(
    () => assets.map((asset) => ({ key: String(asset.id), label: assetOptionLabel(asset) })),
    [assets]
  );

  // The form's error first; else why the list could not load.
  const loadError = isUnavailableOffline(assetsQuery)
    ? dictionary.offline.notAvailableOffline
    : assetsQuery.isError
      ? getErrorMessage(assetsQuery.error, dictionary.masters.common.failed)
      : undefined;

  return (
    <PickerField
      label={label}
      options={options}
      selectedKey={value ? String(value.id) : null}
      selectedLabel={value ? assetOptionLabel(value) : undefined}
      onSelect={(key) =>
        onChange(key === null ? null : (assets.find((asset) => String(asset.id) === key) ?? null))
      }
      loading={assetsQuery.isLoading}
      disabled={disabled}
      error={error ?? loadError}
    />
  );
}
