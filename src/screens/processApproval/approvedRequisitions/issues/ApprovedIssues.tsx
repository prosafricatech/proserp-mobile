import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, IconButton, Text } from 'react-native-paper';
import {
  approvedRequisitionsApi,
  type ApprovedRequisition,
} from '../../../../api/modules/processApproval/approvedRequisitions/services';
import {
  storeIssuesApi,
  type ApprovedIssueRow,
} from '../../../../api/modules/procurement/storeIssues/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { Loading } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import {
  inventoryConsumptionHtml,
  inventoryTransferHtml,
} from '../../../procurement/storeIssues/storeIssueHtml';
import ApprovedIssueForm from './ApprovedIssueForm';

const t = dictionary.approvedRequisitions.issues;

type Props = {
  approved: ApprovedRequisition;
  // ApprovedIssueActionTail: INVENTORY_CONSUMPTIONS_CREATE and not fully issued.
  showIssueButton: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo ApprovedIssueActionTail + ApprovedIssueListItem.
export default function ApprovedIssues({ approved, showIssueButton, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [issuing, setIssuing] = useState(false);

  const issuesQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedIssues', approved.id],
    queryFn: () => storeIssuesApi.forApproval(approved.id),
  });
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedRequisitionDetails', approved.id],
    queryFn: () => approvedRequisitionsApi.details(approved.id),
    enabled: issuing,
  });

  const issues = issuesQuery.data ?? [];

  return (
    <View style={styles.wrap}>
      {showIssueButton ? (
        <Button
          mode="outlined"
          icon="package-variant-closed"
          style={styles.end}
          onPress={() => setIssuing(true)}
        >
          {t.issue}
        </Button>
      ) : null}

      {issuesQuery.isFetching ? (
        <Loading />
      ) : issuesQuery.error ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <Text style={{ color: palette.error }}>{t.loadFailed}</Text>
          </Card.Content>
        </Card>
      ) : issues.length ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          {issues.map((issue, index) => (
            <View key={`${issue.issue_type}-${issue.id}`}>
              {index > 0 ? <Divider /> : null}
              <IssueRow issue={issue} />
            </View>
          ))}
        </Card>
      ) : (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <Text style={{ color: palette.info }}>{t.noIssues}</Text>
          </Card.Content>
        </Card>
      )}

      {issuing && detailsQuery.isFetching ? <Loading /> : null}
      {issuing && !detailsQuery.isFetching && detailsQuery.data ? (
        <ApprovedIssueForm
          approvedRequisition={approved}
          approvedDetails={detailsQuery.data}
          onDismiss={() => setIssuing(false)}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

// One store issue and ApprovedIssueItemAction (View only).
function IssueRow({ issue }: { issue: ApprovedIssueRow }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const [viewing, setViewing] = useState(false);
  const isTransfer = issue.issue_type === 'transfer';
  const storeName = isTransfer
    ? `${issue.source_store?.name || t.notAvailable} → ${issue.destination_store?.name || t.notAvailable}`
    : issue.store?.name || t.notAvailable;
  const issueNo = (isTransfer ? issue.transferNo : issue.consumptionNo) ?? '';

  const documentQuery = useQuery({
    queryKey: [
      'processApproval',
      organizationId,
      isTransfer ? 'transferDetails' : 'inventoryConsumption',
      issue.id,
    ],
    queryFn: async () =>
      isTransfer
        ? ({ kind: 'transfer', transfer: await storeIssuesApi.transfer(issue.id) } as const)
        : ({
            kind: 'consumption',
            consumption: await storeIssuesApi.consumption(issue.id),
          } as const),
    enabled: viewing,
  });

  const html =
    organization && documentQuery.data
      ? documentQuery.data.kind === 'transfer'
        ? inventoryTransferHtml(documentQuery.data.transfer, organization)
        : inventoryConsumptionHtml(documentQuery.data.consumption, organization)
      : null;

  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={styles.bold} accessibilityHint={t.issueNo}>
          {issueNo}
        </Text>
        <Text
          variant="bodySmall"
          style={{ color: palette.textSecondary }}
          accessibilityHint={t.issueDate}
        >
          {readableDate(issue.date)}
        </Text>
        <Text accessibilityHint={isTransfer ? t.sourceToDestination : t.store}>{storeName}</Text>
        {isTransfer ? (
          <Chip
            compact
            style={[
              styles.chip,
              {
                backgroundColor:
                  issue.status === 'Fully Received' ? palette.success : palette.warning,
              },
            ]}
            textStyle={styles.chipText}
            accessibilityHint={t.receiptStatus}
          >
            {issue.status}
          </Chip>
        ) : null}
        {issue.narration ? (
          <Text variant="bodySmall" accessibilityHint={t.narration}>
            {issue.narration}
          </Text>
        ) : null}
      </View>
      <IconButton
        icon="eye-outline"
        size={20}
        accessibilityLabel={t.view}
        onPress={() => setViewing(true)}
      />

      {viewing && documentQuery.isFetching ? <Loading /> : null}
      {viewing && !documentQuery.isFetching ? (
        <DocumentViewer
          title={issueNo}
          fileName={issueNo}
          html={html}
          onDismiss={() => setViewing(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  end: { alignSelf: 'flex-end' },
  flex: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 4 },
  bold: { fontFamily: fonts.semiBold },
  chip: { alignSelf: 'flex-start' },
  chipText: { color: '#fff' },
});
