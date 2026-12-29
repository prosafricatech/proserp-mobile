import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, ProgressBar } from 'react-native-paper';
import { ledgersApi, type LedgerGroup } from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import TreeItemLabel from './TreeItemLabel';
import { ledgerGroupsKey, useLedgerGroupOptions } from './useLedgerGroupOptions';

const g = dictionary.accountsExtra.ledgers.groups;

type NodeProps = {
  node: LedgerGroup;
  depth: number;
  expanded: Set<number>;
  onToggle: (id: number) => void;
  onNotice: (message: string) => void;
};

// One web TreeItem: the label (chevron, name, actions), then the sub-groups indented below it
// while expanded.
function TreeNode({ node, depth, expanded, onToggle, onNotice }: NodeProps) {
  const hasChildren = !!node.children?.length;
  const isExpanded = expanded.has(node.id);

  return (
    <View>
      <View style={{ paddingLeft: depth * 16 }}>
        <TreeItemLabel
          node={node}
          expanded={hasChildren ? isExpanded : undefined}
          onToggle={() => onToggle(node.id)}
          onNotice={onNotice}
        />
      </View>

      {hasChildren && isExpanded
        ? node.children!.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              onNotice={onNotice}
            />
          ))
        : null}
    </View>
  );
}

// Port of live-repo accounts/ledgerGroups/LedgerGroupTree.tsx: the chart of account groups as
// an expandable tree, with web's "Expand all" / "Collapse all" button.
export default function LedgerGroupTree({ onNotice }: { onNotice: (message: string) => void }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  // Same query (and cache) as useLedgerGroupOptions; the tree needs the nested groups.
  const treeQuery = useQuery({
    queryKey: ledgerGroupsKey(authOrganization?.organization.id),
    queryFn: ledgersApi.ledgerGroups,
  });
  const { options } = useLedgerGroupOptions();
  const allIds = useMemo(() => options.map((group) => group.id), [options]);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const expanded = useMemo(() => new Set(expandedIds), [expandedIds]);

  const toggle = (id: number) =>
    setExpandedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        {treeQuery.isLoading ? (
          <ProgressBar indeterminate color={palette.primary} />
        ) : (
          <>
            <View style={styles.toolbar}>
              <Button
                onPress={() => setExpandedIds((current) => (current.length === 0 ? allIds : []))}
              >
                {expandedIds.length === 0 ? g.expandAll : g.collapseAll}
              </Button>
            </View>
            <View accessibilityLabel={g.treeLabel}>
              {(treeQuery.data?.ledgerGroups ?? []).map((node) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  depth={0}
                  expanded={expanded}
                  onToggle={toggle}
                  onNotice={onNotice}
                />
              ))}
            </View>
          </>
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12 },
  content: { gap: 4 },
  toolbar: { flexDirection: 'row', marginBottom: 4 },
});
