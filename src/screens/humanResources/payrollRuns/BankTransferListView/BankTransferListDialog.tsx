import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  payrollRunsApi,
  type SalarySheetType,
} from '../../../../api/modules/humanResources/payrollRuns/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import BankFileDownloadMenu from '../../bankFile/BankFileDownloadMenu';
import { money2, runStatusLabel } from '../payrollRunShared';
import { A4_LANDSCAPE, bankTransferListHtml, bankTransferPeriod } from './bankTransferListHtml';

const t = dictionary.hr.payrollRuns.bankTransfer;

type Props = {
  bankTransfer: SalarySheetType;
  onClose: () => void;
};

// Web saves the blob with an object URL; mobile writes it to the cache and opens the share
// sheet. Some formats (e.g. CRDB) are plain delimited text, not Excel: the Content-Type
// decides the extension, like web's blob.type.
async function shareBankFile(runId: number, format: string) {
  const { buffer, contentType } = await payrollRunsApi.salaryBankFile(runId, format);
  const isText = contentType.startsWith('text/plain');
  const extension = isText ? 'txt' : 'xlsx';
  const file = new File(Paths.cache, `Salary Bank File - ${format}.${extension}`);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(buffer));
  await Sharing.shareAsync(file.uri, {
    mimeType: isText
      ? 'text/plain'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: file.name,
  });
}

const COLUMNS: { key: string; label: string; width: number; right?: boolean }[] = [
  { key: 'sn', label: t.sn, width: 44 },
  { key: 'employee_number', label: t.employeeNo, width: 110 },
  { key: 'name', label: t.employeeName, width: 170 },
  { key: 'bank_name', label: t.bankName, width: 140 },
  { key: 'branch', label: t.branch, width: 120 },
  { key: 'bank_code', label: t.bankCode, width: 100 },
  { key: 'account_number', label: t.accountNumber, width: 140 },
  { key: 'account_name', label: t.accountName, width: 170 },
  { key: 'net_salary', label: t.netPay, width: 120, right: true },
];

// Port of live-repo payrollRuns/BankTransferListView/BankTransferListDialog.tsx: the run's
// salary sheet (bank transfer list) with bank-file downloads and a PDF version. The wide web
// table scrolls sideways.
export default function BankTransferListDialog({ bankTransfer, onClose }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);

  const settings = organization?.settings as Record<string, string> | undefined;
  const mainColor = settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : settings?.main_color || '#2113AD';
  const contrastText = settings?.contrast_text || '#FFFFFF';

  const payrollRun = bankTransfer.run;
  const monthName = dictionary.hr.payrollRuns.months[bankTransfer.run.period.month - 1];
  const payrollPeriod = `${bankTransfer.run.period.year} - ${monthName}`;
  const costCenter = bankTransfer.run.cost_center;
  const rows = bankTransfer.rows;

  const info = (label: string, value: string | number) => (
    <View style={styles.info} key={label}>
      <Text style={[styles.infoLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const cellValue = (row: SalarySheetType['rows'][number], key: string, index: number) => {
    if (key === 'sn') return String(index + 1);
    if (key === 'net_salary') return money2(row.net_salary);
    return (row[key as keyof typeof row] as string | null) ?? '-';
  };

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.title} />
            <BankFileDownloadMenu
              onDownload={(format: string) => shareBankFile(bankTransfer.run.id, format)}
            />
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.processApproval.form.documents.pdf}
              disabled={!organization}
              onPress={() => setShowPdf(true)}
            />
            <Appbar.Action
              icon="close"
              accessibilityLabel={dictionary.hr.payrollRuns.dialogs.close}
              onPress={onClose}
            />
          </Appbar.Header>

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
            <View style={styles.infoGrid}>
              {costCenter ? info(t.costCenter, costCenter?.name ?? '-') : null}
              {info(t.payrollPeriod, payrollPeriod)}
              {info(t.payrollStatus, runStatusLabel(payrollRun.status) || payrollRun.status)}
              {info(t.employeesWithoutBank, bankTransfer.employees_without_bank_account)}
              {info(t.totalEmployees, bankTransfer.total_employees)}
              {info(t.netSalary, money2(bankTransfer.total_net_salary))}
            </View>

            <ScrollView horizontal>
              <View style={[styles.table, { borderColor: palette.divider }]}>
                <View style={styles.row}>
                  {COLUMNS.map((column) => (
                    <Text
                      key={column.key}
                      style={[
                        styles.cell,
                        styles.head,
                        {
                          width: column.width,
                          backgroundColor: mainColor,
                          color: contrastText,
                          textAlign: column.right ? 'right' : 'left',
                        },
                      ]}
                    >
                      {column.label}
                    </Text>
                  ))}
                </View>
                {rows?.map((row, index) => (
                  <View
                    key={index}
                    style={[
                      styles.row,
                      { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
                    ]}
                  >
                    {COLUMNS.map((column) => (
                      <Text
                        key={column.key}
                        style={[
                          styles.cell,
                          {
                            width: column.width,
                            color: palette.textPrimary,
                            textAlign: column.right ? 'right' : 'left',
                          },
                        ]}
                      >
                        {cellValue(row, column.key, index)}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </ScrollView>
        </SafeAreaView>

        {showPdf && organization ? (
          <DocumentViewer
            title={t.docTitle.replace('{period}', bankTransferPeriod(bankTransfer))}
            fileName={t.fileName}
            html={bankTransferListHtml(organization, bankTransfer)}
            printSize={A4_LANDSCAPE}
            onDismiss={() => setShowPdf(false)}
          />
        ) : null}
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  info: { width: '50%', paddingRight: 8 },
  infoLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { paddingHorizontal: 8, paddingVertical: 8 },
  head: { fontFamily: fonts.semiBold },
});
