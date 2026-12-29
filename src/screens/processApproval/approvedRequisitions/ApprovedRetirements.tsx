import { useNavigation } from '@react-navigation/native';
import type { DrawerNavigationProp } from '@react-navigation/drawer';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import {
  approvedRequisitionsApi,
  type ApprovedRequisition,
} from '../../../api/modules/processApproval/approvedRequisitions/services';
import { retirementsApi } from '../../../api/modules/processApproval/retirements/services';
import { useAuth } from '../../../auth/AuthProvider';
import { Loading } from '../../../components/common/ScreenState';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { useAppTheme } from '../../../theme/ThemeProvider';
import RetirementForm from '../retirements/RetirementForm';
import RetirementsListItem from '../retirements/RetirementsListItem';

const t = dictionary.retirements;

type Props = {
  approved: ApprovedRequisition;
  // ImprestRetirementActionTail has no permission check; the caller decides when it shows.
  showRetireButton: boolean;
  onNotice: (message: string) => void;
};

// ImprestRetirementActionTail + ImprestRetirementListItem, shared by the imprest and
// material tabs.
export default function ApprovedRetirements({ approved, showRetireButton, onNotice }: Props) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<DrawerNavigationProp<DrawerParamList>>();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [retiring, setRetiring] = useState(false);

  const retirementsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvalRetirements', approved.id],
    queryFn: () => retirementsApi.forApproval(approved.id),
  });
  // The action tail loads the approval's lines only when the form opens.
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedRequisitionDetails', approved.id],
    queryFn: () => approvedRequisitionsApi.details(approved.id),
    enabled: retiring,
  });

  return (
    <View style={styles.wrap}>
      {showRetireButton ? (
        <Button
          mode="outlined"
          icon="clipboard-check-outline"
          style={styles.end}
          onPress={() => setRetiring(true)}
        >
          {t.tooltips.retireImprest}
        </Button>
      ) : null}
      {retirementsQuery.isFetching ? (
        <Loading />
      ) : (retirementsQuery.data ?? []).length ? (
        (retirementsQuery.data ?? []).map((retirement) => (
          <RetirementsListItem
            key={retirement.id}
            retirement={retirement}
            onPress={() =>
              navigation.navigate('RetirementDetails', {
                id: retirement.id,
                approvedRequisition: approved,
              })
            }
          />
        ))
      ) : (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <Text style={{ color: palette.info }}>{t.noRetirements}</Text>
          </Card.Content>
        </Card>
      )}

      {retiring && detailsQuery.isFetching ? <Loading /> : null}
      {retiring && !detailsQuery.isFetching ? (
        <RetirementForm
          retirement={null}
          approvedRequisition={approved}
          approvedDetails={detailsQuery.data}
          onDismiss={() => setRetiring(false)}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  end: { alignSelf: 'flex-end' },
});
