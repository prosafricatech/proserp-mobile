import {
  useNavigation,
  useRoute,
  type NavigationProp,
  type ParamListBase,
} from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Chip, Portal, Snackbar, Text } from 'react-native-paper';
import {
  employeesApi,
  type Employee,
} from '../../../../api/modules/humanResources/employees/services';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import EmployeeForm from '../EmployeeForm';
import EmployeePhotoUpload from '../EmployeePhotoUpload';
import { employmentTypeLabel, formatEnumLabel, useEmployeesKey } from '../employeesShared';
import { AuditTrailTab } from './auditTrail/AuditTrailTab';
import { SalaryHistoryTab } from './auditTrail/SalaryHistoryTab';
import { EmployeeAllowances } from './employeeAllowances/EmployeeAllowances';
import { EmployeeBankAccounts } from './employeeBankAccounts/EmployeeBankAccounts';
import { EmployeeDeductions } from './employeeDeductions/EmployeeDeductions';
import { EmployeeEmployerContributions } from './employeeEmployerContributions/EmployeeEmployerContributions';
import { EmployeeLeaveTab } from './EmployeeLeaveTab';
import { EmployeesContracts } from './employeesContracts/EmployeesContracts';
import { NextOfKins } from './nextOfKins/NextOfKins';
import { PersonalInfoTab } from './PersonalInfoTab';
import type { EmployeeProfileSectionProps } from './types';

const t = dictionary.hr.employees.profile;
const tips = dictionary.tooltips;

type TabKey =
  | 'personalInfo'
  | 'contracts'
  | 'bankAccounts'
  | 'nextOfKin'
  | 'allowances'
  | 'deductions'
  | 'employerContributions'
  | 'leave'
  | 'attachments'
  | 'movements'
  | 'salaryHistory';

// Web tab order.
const TABS: { key: TabKey; label: string }[] = [
  { key: 'personalInfo', label: t.tabs.personalInfo },
  { key: 'contracts', label: t.tabs.contracts },
  { key: 'bankAccounts', label: t.tabs.bankAccounts },
  { key: 'nextOfKin', label: t.tabs.nextOfKin },
  { key: 'allowances', label: t.tabs.allowances },
  { key: 'deductions', label: t.tabs.deductions },
  { key: 'employerContributions', label: t.tabs.employerContributions },
  { key: 'leave', label: t.tabs.leave },
  { key: 'attachments', label: t.tabs.attachments },
  { key: 'movements', label: t.tabs.movements },
  { key: 'salaryHistory', label: t.tabs.salaryHistory },
];

const SECTIONS: Partial<Record<TabKey, React.ComponentType<EmployeeProfileSectionProps>>> = {
  personalInfo: PersonalInfoTab,
  contracts: EmployeesContracts,
  bankAccounts: EmployeeBankAccounts,
  nextOfKin: NextOfKins,
  allowances: EmployeeAllowances,
  deductions: EmployeeDeductions,
  employerContributions: EmployeeEmployerContributions,
  leave: EmployeeLeaveTab,
  movements: AuditTrailTab,
  salaryHistory: SalaryHistoryTab,
};

type ProfileRoute = { key: string; name: string; params: { id: number } };

// Port of live-repo employees/profile/EmployeeProfile.tsx + EmployeeProfileProvider.tsx
// (route /humanResources/employees/[id]). The provider's query becomes a screen query and
// every section receives { employee, reFetchEmployee } instead of the context.
export function EmployeeProfile() {
  const { palette } = useAppTheme();
  const route = useRoute<ProfileRoute>();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const employeeId = route.params.id;
  const queryClient = useQueryClient();
  const employeesKey = useEmployeesKey();

  // Mobile: web keeps the active tab in sessionStorage; here it lives in component state.
  const [activeTab, setActiveTab] = useState<TabKey>('personalInfo');
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- Employee query (web EmployeeProfileProvider) ----
  const employeeQuery = useQuery({
    queryKey: [...employeesKey, 'detail', employeeId],
    queryFn: () => employeesApi.show(employeeId),
    enabled: !!employeeId,
  });
  const employee = employeeQuery.data ?? null;
  const reFetchEmployee = () => void employeeQuery.refetch();

  // ---- Mutations ----
  const deleteMutation = useMutation({
    mutationFn: (id: number) => employeesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...employeesKey, 'list'] });
      setNotice(t.messages.deleted);
      navigation.goBack();
    },
    onError: () => setNotice(t.messages.deleteError),
  });

  // Edit loads the full employee first (web fetchEmployeeForEdit).
  const editLoadMutation = useMutation({
    mutationFn: (id: number) => employeesApi.show(id),
    onSuccess: (fullEmployee) => setEditingEmployee(fullEmployee),
    onError: () => setNotice(t.messages.loadError),
  });

  if (employeeQuery.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator />
      </View>
    );
  }

  const fullName = employee
    ? `${employee.first_name ?? ''} ${employee.middle_name ?? ''} ${employee.last_name ?? ''}`.trim()
    : '';
  const empTypeBadge = employmentTypeLabel(employee?.employment_type, formatEnumLabel);
  const subtitle = [
    employee?.employee_number,
    employee?.department?.name ? ` · ${employee.department.name}` : '',
    employee?.active_contract?.designation?.title
      ? ` · ${employee.active_contract.designation.title}`
      : '',
  ].join('');

  const selectTab = (key: TabKey) => {
    setActiveTab(key);
    // Mobile: web's AttachmentForm is inline; the mobile one is a full-screen sheet.
    if (key === 'attachments') setAttachmentsOpen(true);
  };

  const Section = SECTIONS[activeTab];

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* Header */}
      <View style={styles.header}>
        {employee ? (
          <EmployeePhotoUpload
            employeeId={employee.id}
            photoPath={employee.photo_path}
            firstName={employee.first_name}
            size={64}
            onChanged={reFetchEmployee}
          />
        ) : null}
        <View style={styles.headerText}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{fullName}</Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {subtitle}
          </Text>
          {employee?.manager ? (
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {`${t.reportsTo}: `}
              <Text
                accessibilityRole="link"
                style={{ color: palette.primary }}
                onPress={() => navigation.navigate('EmployeeProfile', { id: employee.manager!.id })}
              >
                {`${employee.manager.first_name} ${employee.manager.last_name}`}
              </Text>
            </Text>
          ) : null}
          <View style={styles.badges}>
            {empTypeBadge ? (
              <Chip
                compact
                mode="outlined"
                style={{ borderColor: palette.primary }}
                textStyle={{ color: palette.primary }}
              >
                {empTypeBadge}
              </Chip>
            ) : null}
            {employee?.join_date ? (
              <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                {t.joinedOn.replace('{date}', readableDate(employee.join_date, false))}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          compact
          mode="outlined"
          icon="pencil-outline"
          accessibilityLabel={tips.editEmployee}
          loading={editLoadMutation.isPending}
          disabled={editLoadMutation.isPending || !employee}
          onPress={() => employee && editLoadMutation.mutate(employee.id)}
        >
          {t.buttons.edit}
        </Button>
        <Button
          compact
          mode="outlined"
          textColor={palette.error}
          accessibilityLabel={tips.deleteEmployee}
          disabled={!employee || deleteMutation.isPending}
          onPress={() => setConfirmDelete(true)}
        >
          {t.buttons.delete}
        </Button>
      </View>

      {/* Tabs */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {TABS.map((tab) => (
            <Chip
              key={tab.key}
              selected={activeTab === tab.key}
              showSelectedCheck={false}
              mode={activeTab === tab.key ? 'flat' : 'outlined'}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === tab.key }}
              onPress={() => selectTab(tab.key)}
            >
              {tab.label}
            </Chip>
          ))}
        </ScrollView>
      </View>

      {/* Tab content: sections render their own lists, so they get a flex container. */}
      <View style={styles.content}>
        {employee && Section ? (
          <Section employee={employee} reFetchEmployee={reFetchEmployee} />
        ) : null}
        {employee && activeTab === 'attachments' ? (
          <View style={styles.attachments}>
            <Button mode="outlined" icon="paperclip" onPress={() => setAttachmentsOpen(true)}>
              {t.tabs.attachments}
            </Button>
          </View>
        ) : null}
      </View>

      {employee ? (
        <AttachmentForm
          visible={attachmentsOpen}
          onDismiss={() => setAttachmentsOpen(false)}
          attachment_name={t.attachmentName}
          attachment_sourceNo={employee.employee_number || String(employee.id)}
          attachmentable_type="employee"
          attachmentable_id={employee.id}
        />
      ) : null}

      {editingEmployee ? (
        <EmployeeForm
          employee={editingEmployee}
          onSaved={setNotice}
          onDismiss={() => {
            setEditingEmployee(null);
            reFetchEmployee();
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.dialogs.deleteTitle}
        message={t.dialogs.deleteContent}
        confirmLabel={t.buttons.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (employee) deleteMutation.mutate(employee.id);
        }}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  headerText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 20 },
  badges: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  content: { flex: 1 },
  attachments: { padding: 16, alignItems: 'flex-start' },
});
