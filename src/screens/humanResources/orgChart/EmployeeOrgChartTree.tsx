import * as Print from 'expo-print';
import React, { useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Divider,
  IconButton,
  Menu,
  Modal,
  Portal,
  Snackbar,
  Text,
} from 'react-native-paper';
import { captureRef } from 'react-native-view-shot';
import { getErrorMessage } from '../../../api/client';
import type { OrgChartNode } from '../../../api/modules/humanResources/orgChart/services';
import { dictionary } from '../../../i18n';
import { sharePdf, shareImage } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useHrNavigation } from '../hrDashboard/useHrNavigation';
import { useEmployeeOrgChart } from './useEmployeeOrgChart';

const t = dictionary.hr.orgChart;
const a11y = dictionary.accessibility;

// Web treegraph colours: the root in #007ad0, level 2 coloured by point from Highcharts'
// default palette, deeper levels inheriting their level-2 branch colour.
const ROOT_COLOR = '#007ad0';
const BRANCH_COLORS = [
  '#2caffe',
  '#544fc5',
  '#00e272',
  '#fe6a35',
  '#6b8abc',
  '#d568fb',
  '#2ee0ca',
  '#fa4b42',
  '#feb56a',
  '#91e8e1',
];
const INDENT = 18;

type NodeProps = {
  node: OrgChartNode;
  depth: number;
  color: string;
  collapsed: Set<number>;
  onToggle: (id: number) => void;
  onOpen?: (id: number) => void;
};

// One employee box, with its reports indented below it. Web's Highcharts treegraph lays the
// tree out sideways on a scrolling canvas; a phone gets an indented, collapsible list instead.
function OrgChartNodeRow({ node, depth, color, collapsed, onToggle, onOpen }: NodeProps) {
  const { palette } = useAppTheme();
  const children = node.children || [];
  const isCollapsed = collapsed.has(node.id);
  const name = `${node.first_name} ${node.last_name}`;
  const designation = node.active_contract?.designation?.title || '';

  return (
    <View>
      <View style={[styles.nodeRow, { marginLeft: depth * INDENT }]}>
        {children.length > 0 ? (
          <IconButton
            icon={isCollapsed ? 'chevron-right' : 'chevron-down'}
            size={20}
            style={styles.toggle}
            accessibilityLabel={(isCollapsed ? t.expand : t.collapse).replace('{name}', name)}
            onPress={() => onToggle(node.id)}
          />
        ) : (
          <View style={styles.togglePlaceholder} />
        )}
        <Pressable
          onPress={onOpen ? () => onOpen(node.id) : undefined}
          disabled={!onOpen}
          accessibilityRole={onOpen ? 'button' : undefined}
          accessibilityLabel={designation ? `${name}, ${designation}` : name}
          style={({ pressed }) => [
            styles.nodeBox,
            {
              borderColor: palette.divider,
              borderLeftColor: color,
              backgroundColor: palette.paper,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text numberOfLines={1} style={[styles.nodeName, { color: palette.textPrimary }]}>
            {name}
          </Text>
          {designation ? (
            <Text variant="bodySmall" numberOfLines={1} style={{ color: palette.textSecondary }}>
              {designation}
            </Text>
          ) : null}
        </Pressable>
      </View>

      {!isCollapsed
        ? children.map((child, index) => (
            <OrgChartNodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              color={depth === 0 ? BRANCH_COLORS[index % BRANCH_COLORS.length] : color}
              collapsed={collapsed}
              onToggle={onToggle}
              onOpen={onOpen}
            />
          ))
        : null}
    </View>
  );
}

// Port of live-repo orgChart/EmployeeOrgChartTree.tsx.
export default function EmployeeOrgChartTree({ title }: { title: string }) {
  const { palette } = useAppTheme();
  const { orgChart, isLoading, isFetching, refetchOrgChart } = useEmployeeOrgChart();
  const { openEmployee } = useHrNavigation();
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const [menu, setMenu] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // captureRef photographs the whole tree view (collapsable={false}), like Highcharts' export.
  const shot = useRef<React.ComponentRef<typeof View>>(null);

  const toggle = (id: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // ===== Export menu (Highcharts exporting module) =====

  const run = (task: () => Promise<void>) => {
    setMenu(false);
    task().catch((error) => setMessage(getErrorMessage(error)));
  };
  const capture = (format: 'png' | 'jpg') =>
    captureRef(shot, { format, quality: 1, result: 'tmpfile' });
  const imageHtml = async () => {
    const base64 = await captureRef(shot, { format: 'png', result: 'base64' });
    return `
      <html>
        <body style="margin: 0; display: flex; justify-content: center">
          <img style="max-width: 100%" src="data:image/png;base64,${base64}" />
        </body>
      </html>`;
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const tree = (
    <View>
      {(orgChart || []).map((node) => (
        <OrgChartNodeRow
          key={node.id}
          node={node}
          depth={0}
          color={ROOT_COLOR}
          collapsed={collapsed}
          onToggle={toggle}
          onOpen={openEmployee}
        />
      ))}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.heading}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {title}
        </Text>
        {orgChart && orgChart.length > 0 ? (
          <Menu
            visible={menu}
            onDismiss={() => setMenu(false)}
            anchor={
              <IconButton
                icon="menu"
                mode="outlined"
                size={20}
                accessibilityLabel={a11y.chartContextMenu}
                onPress={() => setMenu(true)}
              />
            }
          >
            <Menu.Item
              title={a11y.viewFullscreen}
              onPress={() => {
                setMenu(false);
                setFullScreen(true);
              }}
            />
            <Menu.Item
              title={a11y.printChart}
              onPress={() =>
                run(async () => {
                  await Print.printAsync({ html: await imageHtml() });
                })
              }
            />
            <Divider />
            <Menu.Item
              title={a11y.downloadPng}
              onPress={() =>
                run(async () => shareImage(await capture('png'), 'chart.png', 'image/png'))
              }
            />
            <Menu.Item
              title={a11y.downloadJpeg}
              onPress={() =>
                run(async () => shareImage(await capture('jpg'), 'chart.jpg', 'image/jpeg'))
              }
            />
            <Menu.Item
              title={a11y.downloadPdf}
              onPress={() => run(async () => sharePdf(await imageHtml(), 'chart.pdf'))}
            />
          </Menu>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetchOrgChart()}
            tintColor={palette.primary}
          />
        }
      >
        {!orgChart || orgChart.length === 0 ? (
          <View style={[styles.card, { backgroundColor: palette.paper }]}>
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {t.noEmployees}
            </Text>
          </View>
        ) : (
          <ScrollView horizontal contentContainerStyle={styles.horizontal}>
            <View
              ref={shot}
              collapsable={false}
              style={[styles.card, { backgroundColor: palette.paper }]}
            >
              <Text style={[styles.chartTitle, { color: palette.textPrimary }]}>{title}</Text>
              {tree}
            </View>
          </ScrollView>
        )}
      </ScrollView>

      <Portal>
        <Modal
          visible={fullScreen}
          onDismiss={() => setFullScreen(false)}
          contentContainerStyle={[styles.fullScreen, { backgroundColor: palette.paper }]}
        >
          <View style={styles.heading}>
            <Text style={[styles.chartTitle, styles.flex, { color: palette.textPrimary }]}>
              {title}
            </Text>
            <IconButton
              icon="close"
              accessibilityLabel={dictionary.tooltips.close}
              onPress={() => setFullScreen(false)}
            />
          </View>
          <ScrollView>
            <ScrollView horizontal>{tree}</ScrollView>
          </ScrollView>
        </Modal>
        <Snackbar visible={!!message} onDismiss={() => setMessage(null)} duration={3000}>
          {message}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  title: { fontFamily: fonts.bold, flexShrink: 1 },
  content: { paddingBottom: 28 },
  horizontal: { flexGrow: 1 },
  card: { borderRadius: 12, padding: 14, minWidth: '100%' },
  chartTitle: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center', marginBottom: 12 },
  nodeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  toggle: { margin: 0, width: 28, height: 28 },
  togglePlaceholder: { width: 28 },
  nodeBox: {
    minWidth: 180,
    maxWidth: 260,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  nodeName: { fontFamily: fonts.semiBold, fontSize: 13 },
  fullScreen: { flex: 1, margin: 0, padding: 16 },
});
