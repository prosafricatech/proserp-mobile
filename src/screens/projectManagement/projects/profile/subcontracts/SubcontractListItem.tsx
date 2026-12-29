// Port of live-repo projectManagement/projects/profile/subcontracts/SubcontractListItem.jsx: one
// subcontract as an accordion. The summary shows the subcontractor and contract number, the
// contract period, the reference and remarks, the contract sum and the row actions; expanded, it
// shows the Tasks, Certificates, Material Used and Attachments tabs (only the active one renders,
// like web).
// Mobile: the details mount on the first expand and stay mounted (hidden) while collapsed, so an
// opened tab keeps its data, like web's always-mounted accordion details.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Icon, Text } from 'react-native-paper';
import type {
  Project,
  Subcontract,
  TimelineActivity,
} from '../../../../../api/modules/projectManagement/types';
import { money } from '../../../../../components/documents/documentHtml';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import SubcontractItemActions from './SubcontractItemActions';
import SubcontractAttachments from './tabs/attachments/SubcontractAttachments';
import CertificatesTab from './tabs/certificatesTab/CertificatesTab';
import SubcontractMaterialIssuedTab from './tabs/materialIssued/SubcontractMaterialIssuedTab';
import SubcontractTasksTab from './tabs/tasks/SubcontractTasksTab';

const t = dictionary.projectManagement.subcontracts;
const core = dictionary.projectManagement.core;
const tips = dictionary.tooltips;

type TabKey = 'tasks' | 'certificates' | 'materialUsed' | 'attachments';

// Web Tabs, in order.
const TABS: { key: TabKey; label: string }[] = [
  { key: 'tasks', label: t.tabs.tasks },
  { key: 'certificates', label: t.tabs.certificates },
  { key: 'materialUsed', label: t.tabs.materialUsed },
  { key: 'attachments', label: core.common.attachments },
];

// Web: "{commencement} → {completion}", each part only when its date is set.
const contractPeriod = (subcontract: Subcontract) =>
  `${subcontract.commencement_date ? readableDate(subcontract.commencement_date, false) : ''} ${
    subcontract.completion_date ? `→ ${readableDate(subcontract.completion_date, false)}` : ''
  }`.trim();

type Props = {
  subcontract: Subcontract;
  project: Project;
  timelineActivities: TimelineActivity[];
  onNotice: (message: string, isError?: boolean) => void;
};

export default function SubcontractListItem({
  subcontract,
  project,
  timelineActivities,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('tasks');

  const toggle = () => {
    setExpanded((value) => !value);
    setMounted(true);
  };

  const period = contractPeriod(subcontract);
  const contractSum =
    subcontract.contract_sum != null
      ? money(Number(subcontract.contract_sum), subcontract.currency?.code)
      : '';

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.summary}>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={styles.summaryPress}
        >
          {/* Web expand icon: + / - in a bordered box, primary while expanded. */}
          <View
            style={[
              styles.expandIcon,
              { borderColor: expanded ? palette.primary : palette.textSecondary },
            ]}
          >
            <Icon
              source={expanded ? 'minus' : 'plus'}
              size={18}
              color={expanded ? palette.primary : palette.textSecondary}
            />
          </View>

          <View style={styles.body}>
            <Text
              accessibilityLabel={`${tips.subContractor}: ${subcontract.subcontractor?.name ?? ''}`}
              style={[styles.name, { color: palette.textPrimary }]}
            >
              {subcontract.subcontractor?.name}
            </Text>
            {subcontract.subcontractNo ? (
              <Text
                accessibilityLabel={`${tips.contractNo}: ${subcontract.subcontractNo}`}
                style={[styles.secondary, { color: palette.textSecondary }]}
              >
                {subcontract.subcontractNo}
              </Text>
            ) : null}
            {period ? (
              <Text
                accessibilityLabel={`${tips.contractPeriod}: ${period}`}
                numberOfLines={1}
                style={[styles.period, { color: palette.textPrimary }]}
              >
                {period}
              </Text>
            ) : null}
            {subcontract.reference ? (
              <Text
                accessibilityLabel={`${tips.reference}: ${subcontract.reference}`}
                style={[styles.text, { color: palette.textPrimary }]}
              >
                {subcontract.reference}
              </Text>
            ) : null}
            {subcontract.remarks ? (
              <Text
                accessibilityLabel={`${tips.remarks}: ${subcontract.remarks}`}
                style={[styles.secondary, { color: palette.textSecondary }]}
              >
                {subcontract.remarks}
              </Text>
            ) : null}
            {contractSum ? (
              <Text
                accessibilityLabel={`${tips.amount}: ${contractSum}`}
                style={[styles.amount, { color: palette.textPrimary }]}
              >
                {contractSum}
              </Text>
            ) : null}
          </View>
        </Pressable>

        <SubcontractItemActions subcontract={subcontract} project={project} onNotice={onNotice} />
      </View>

      {mounted ? (
        <View style={[styles.details, !expanded && styles.hidden]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabs}
          >
            {TABS.map((tab) => (
              <Chip
                key={tab.key}
                selected={activeTab === tab.key}
                showSelectedOverlay
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === tab.key }}
                onPress={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </Chip>
            ))}
          </ScrollView>

          {activeTab === 'tasks' ? (
            <SubcontractTasksTab
              subcontract={subcontract}
              projectId={project.id}
              timelineActivities={timelineActivities}
              isExpanded={expanded}
              onNotice={onNotice}
            />
          ) : null}
          {activeTab === 'certificates' ? <CertificatesTab subcontract={subcontract} /> : null}
          {activeTab === 'materialUsed' ? (
            <SubcontractMaterialIssuedTab subcontract={subcontract} />
          ) : null}
          {activeTab === 'attachments' ? (
            <SubcontractAttachments subcontract={subcontract} onNotice={onNotice} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderTopWidth: 2,
    borderRadius: 8,
    marginBottom: 8,
    overflow: 'hidden',
  },
  summary: { flexDirection: 'row', alignItems: 'flex-start', paddingRight: 4 },
  summaryPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingLeft: 12,
    paddingVertical: 12,
  },
  expandIcon: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 2,
    marginTop: 2,
  },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.medium, fontSize: 16 },
  secondary: { fontSize: 14 },
  period: { fontSize: 14, lineHeight: 21 },
  text: { fontSize: 15 },
  amount: { fontFamily: fonts.semiBold, fontSize: 18, marginTop: 4 },
  details: { paddingHorizontal: 4, paddingBottom: 16 },
  hidden: { display: 'none' },
  tabs: { gap: 8, paddingHorizontal: 8, paddingVertical: 8 },
});
