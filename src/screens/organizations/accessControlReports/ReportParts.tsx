// The parts the three access control reports share: web's export row (ReportExportButtons, with
// the Users vs Roles switch beside it), its progress bar and load error, web's PDF toggle (and the
// call that records the export), and the cards that stand in for web's table rows.

import type { UseQueryResult } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, IconButton, ProgressBar, Text } from 'react-native-paper';
import InlineAlert from '../../../components/common/InlineAlert';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';
import { readableDate } from '../../dashboard/format';

const t = dictionary.admin.accessControlReports;

/**
 * Web handleTogglePdf: each press of the PDF button shows or hides the PDF, and records an export
 * on the server, fire and forget (a failure never blocks the PDF). Mobile shows the PDF in
 * DocumentViewer; `printedOn` is when it was opened (web's Printed On).
 */
export function usePdfToggle(markExported: () => Promise<void>) {
  const [printedOn, setPrintedOn] = useState<string | null>(null);

  const recordExport = () => {
    markExported().catch(() => {});
  };

  const open = () => {
    setPrintedOn(readableDate(undefined, true));
    recordExport();
  };

  // WEB-QUIRK: web records an export on every press of its PDF toggle, the press that hides the
  // PDF again too. Closing the viewer is that press here, so it records one as well.
  const close = () => {
    setPrintedOn(null);
    recordExport();
  };

  return { visible: printedOn !== null, printedOn: printedOn ?? '', open, close };
}

/** The row above a report: web's controls on the left (if any) and its PDF button. */
export function ReportToolbar({
  children,
  onPdf,
}: {
  children?: React.ReactNode;
  onPdf: () => void;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.toolbar}>
      <View style={styles.toolbarStart}>{children}</View>
      {/* Web ReportExportButtons: a red PDF icon in an outlined box, "Export PDF" its tooltip. */}
      <IconButton
        icon="file-pdf-box"
        mode="outlined"
        size={28}
        iconColor={palette.error}
        accessibilityLabel={t.buttons.exportPdf}
        onPress={onPdf}
        style={styles.pdfButton}
      />
    </View>
  );
}

/**
 * Under the toolbar: web's progress bar while the report loads (the rows are hidden meanwhile, as
 * on web), the offline notice, or web's load error (a snackbar there) with a retry.
 */
export function ReportStatus({ query }: { query: UseQueryResult<unknown[]> }) {
  if (query.isFetching) return <ProgressBar indeterminate />;

  if (isUnavailableOffline(query)) {
    return <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>;
  }

  if (query.isError) {
    return (
      <View style={styles.error}>
        <InlineAlert severity="error">{t.messages.loadError}</InlineAlert>
        <Button mode="outlined" onPress={() => void query.refetch()}>
          {dictionary.shell.retry}
        </Button>
      </View>
    );
  }

  return null;
}

/** The list's empty state: web shows the table's header and no rows. */
export function ReportEmpty({ query }: { query: UseQueryResult<unknown[]> }) {
  const { palette } = useAppTheme();
  if (query.isFetching || query.isError || query.data === undefined) return null;

  return (
    <Text style={[styles.empty, { color: palette.textSecondary }]}>
      {dictionary.masters.common.empty}
    </Text>
  );
}

/** One row of web's table. */
export function ReportCard({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.cardContent}>{children}</Card.Content>
    </Card>
  );
}

/** A row's name (web body1, medium weight). */
export function CardTitle({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();

  return <Text style={[styles.title, { color: palette.textPrimary }]}>{children}</Text>;
}

/** A small heading over a group of values (web caption, bold). */
export function Caption({
  children,
  uppercase = false,
}: {
  children: string;
  uppercase?: boolean;
}) {
  const { palette } = useAppTheme();

  return (
    <Text
      variant="labelSmall"
      style={[
        styles.caption,
        { color: palette.textSecondary },
        uppercase ? styles.uppercase : null,
      ]}
    >
      {children}
    </Text>
  );
}

/** Secondary text: web body2 in text.secondary, or its caption when `small`. */
export function Muted({ children, small = false }: { children: string; small?: boolean }) {
  const { palette } = useAppTheme();

  return (
    <Text variant={small ? 'bodySmall' : 'bodyMedium'} style={{ color: palette.textSecondary }}>
      {children}
    </Text>
  );
}

/** One of web's table columns as "Label: value"; an empty value shows nothing, as web's cell. */
export function Field({ label, value }: { label: string; value?: string | null }) {
  const { palette } = useAppTheme();
  if (!value) return null;

  return (
    <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
      <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
        {`${label}: `}
      </Text>
      {value}
    </Text>
  );
}

/**
 * Web's small outlined Chip, drawn as a light View: a role can hold hundreds of permissions.
 * `color` tints the border and text (web's success chip); grey otherwise.
 */
export function Pill({
  label,
  color,
  accessibilityLabel,
}: {
  label: string;
  color?: string;
  accessibilityLabel?: string;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[styles.pill, { borderColor: color ?? palette.divider }]}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    >
      <Text variant="bodySmall" style={{ color: color ?? palette.textPrimary }}>
        {label}
      </Text>
    </View>
  );
}

/** Pills that wrap onto as many lines as they need. */
export function Pills({ children }: { children: React.ReactNode }) {
  return <View style={styles.pills}>{children}</View>;
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toolbarStart: { flex: 1 },
  pdfButton: { margin: 0 },
  error: { gap: 8, alignItems: 'flex-start' },
  empty: { textAlign: 'center', paddingVertical: 24 },
  cardContent: { gap: 6 },
  title: { fontFamily: fonts.medium, fontSize: 16 },
  caption: { fontFamily: fonts.bold, marginTop: 4 },
  uppercase: { textTransform: 'uppercase' },
  pill: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
