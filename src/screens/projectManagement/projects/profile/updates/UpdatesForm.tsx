// Port of live-repo projectManagement/projects/profile/updates/UpdatesForm.jsx: the new / edit
// project update form, full screen, with the Description tab (rich-text editor) and the Tasks
// Progress tab (the task progress add form, then the lines with their materials).
// Rendered in a Portal (outside ProjectProfileProvider): the project and its timeline come as
// props.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Chip,
  Dialog,
  IconButton,
  Modal,
  Portal,
  ProgressBar,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../../api/client';
import { updatesApi } from '../../../../../api/modules/projectManagement/updates/services';
import type {
  Project,
  ProjectUpdate,
  ProjectUpdatePayload,
  TimelineActivity,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import DescriptionTab, { type DescriptionTabHandle } from './tab/DescriptionTab';
import TaskProgress, {
  type TaskLineValues,
  type TaskProgressFormHandle,
} from './tab/taskProgress/TaskProgress';
import TaskProgressRow from './tab/taskProgress/TaskProgressRow';
import { initialLines, parseDescription, type MaterialLine, type TaskLine } from './updateLines';

const u = dictionary.projectManagement.updates;
const f = u.form;
const tips = dictionary.tooltips;

type TabKey = 'description' | 'tasksProgress';
const TABS: TabKey[] = ['description', 'tasksProgress'];

type Props = {
  // The update's details (GET /project-updates/{id}) when editing; none for a new update.
  update?: ProjectUpdate | null;
  project: Project;
  timelineActivities: TimelineActivity[];
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function UpdatesForm({
  update = null,
  project,
  timelineActivities,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // ---------- State ----------
  const [activeTab, setActiveTab] = useState<TabKey>('description');
  const [description, setDescription] = useState<string | null>(() =>
    update ? parseDescription(update.description) : null
  );
  const [lines, setLines] = useState<TaskLine[]>(() => initialLines(update));
  const [removedLines, setRemovedLines] = useState<TaskLine[]>([]);
  const [showWarning, setShowWarning] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const descriptionTab = useRef<DescriptionTabHandle>(null);

  // WEB-QUIRK: web shows a loading bar while it edits an update that has neither a description
  // nor task progress (it waits for details that are already there).
  const isHydrating = !!update && !update.description && !update.task_executions;

  // ---------- Open task progress forms (add form and rows being edited) ----------
  const taskForms = useRef(new Map<string, TaskProgressFormHandle>());
  const trackTaskForm = (key: string, handle: TaskProgressFormHandle | null) => {
    if (handle) taskForms.current.set(key, handle);
    else taskForms.current.delete(key);
  };

  // ---------- Lines (web taskProgressItems) ----------
  const applyLine = (values: TaskLineValues, index: number) =>
    setLines((current) =>
      index > -1
        ? // A row edit keeps the line's materials (they are not on the form).
          current.map((line, position) =>
            position === index ? { ...values, material_used: line.material_used } : line
          )
        : [...current, { ...values, material_used: [] }]
    );

  // Web also records removed lines: their quantities go back to what is left of the task.
  const removeLine = (index: number) => {
    const removed = lines[index];
    setLines((current) => current.filter((_, position) => position !== index));
    if (!removed) return;
    setRemovedLines((current) =>
      current.some(
        (item) => item.id === removed.id && item.execution_date === removed.execution_date
      )
        ? current
        : [...current, removed]
    );
  };

  const changeMaterials = (index: number, change: (materials: MaterialLine[]) => MaterialLine[]) =>
    setLines((current) =>
      current.map((line, position) =>
        position === index ? { ...line, material_used: change(line.material_used) } : line
      )
    );

  // ---------- Save ----------
  const saveMutation = useMutation({
    mutationFn: (payload: ProjectUpdatePayload) =>
      update?.id ? updatesApi.update({ ...payload, id: update.id }) : updatesApi.create(payload),
    onSuccess: (data) => {
      // Web invalidates ['projectUpdates'] and ['editProjectUpdate']. Mobile also refreshes the
      // figures the update changes: the tasks' executed quantities (timeline) and what is left
      // on each subcontract.
      void queryClient.invalidateQueries({ queryKey: projectKeys.updates.all(organizationId) });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.timelineActivities(organizationId, project.id),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.options(organizationId, project.id),
      });
      if (data?.message) onNotice(data.message);
      onClose();
    },
    // Web closes the form before the answer and shows the error over the list; mobile keeps the
    // form open with its input.
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  // A second press while the update is being saved does nothing.
  const saving = useRef(false);
  const submit = async (withoutAdd: boolean) => {
    if (saving.current) return;
    // Deviation (user decision, 2026-12-23): web keeps one isDirty flag that only its add form
    // sets, and only once a task is picked, so a line being edited in a row, or a quantity typed
    // before the task, is dropped unasked. Mobile asks each open task progress form (the add
    // form and every row being edited) whether it holds input that is not on the list. The
    // warning keeps web's two buttons: "Return and Add" and "Submit without add".
    const hasUnaddedLine = [...taskForms.current.values()].some((form) => form.isDirty());
    if (!withoutAdd && hasUnaddedLine) {
      setShowWarning(true);
      return;
    }
    setShowWarning(false);

    saving.current = true;
    try {
      await saveMutation.mutateAsync({
        id: update?.id || null,
        project_id: project.id,
        description: [description],
        tasks_executions: lines,
        // WEB-QUIRK: the update date is "now", also when an update is edited.
        update_date: dayjs().toISOString(),
      });
    } catch {
      // Shown by onError.
    } finally {
      saving.current = false;
    }
  };

  // ---------- Tabs ----------
  const selectTab = (tab: TabKey) => {
    // The editor's keyboard belongs to a WebView: it is closed by the editor itself.
    descriptionTab.current?.dismissKeyboard();
    Keyboard.dismiss();
    setActiveTab(tab);
  };

  const pending = saveMutation.isPending;

  return (
    <>
      <Portal>
        <Modal
          visible
          onDismiss={onClose}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.Content title={update ? f.titles.edit : f.titles.new} />
              <Appbar.Action icon="close" accessibilityLabel={tips.close} onPress={onClose} />
            </Appbar.Header>

            {/* ---------- Tabs ---------- */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabs}
              accessibilityRole="tablist"
              style={styles.tabBar}
            >
              {TABS.map((tab) => {
                const selected = tab === activeTab;
                return (
                  <Chip
                    key={tab}
                    selected={selected}
                    showSelectedCheck={false}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => selectTab(tab)}
                    style={selected ? { backgroundColor: palette.primary } : null}
                    textStyle={selected ? { color: palette.primaryContrast } : null}
                  >
                    {u.list.tabs[tab]}
                  </Chip>
                );
              })}
            </ScrollView>

            <ProgressBar indeterminate visible={isHydrating} />

            {/* ---------- Tab content (web keeps both tabs mounted) ---------- */}
            <View style={styles.flex}>
              <TabPanel visible={activeTab === 'description'}>
                <View style={styles.descriptionPanel}>
                  <DescriptionTab
                    ref={descriptionTab}
                    value={description}
                    onChange={setDescription}
                    active={activeTab === 'description'}
                  />
                </View>
              </TabPanel>

              <TabPanel visible={activeTab === 'tasksProgress'}>
                <KeyboardAwareScrollView
                  style={styles.flex}
                  contentContainerStyle={styles.tasksContent}
                  keyboardShouldPersistTaps="handled"
                  bottomOffset={24}
                >
                  <View style={styles.addForm}>
                    <TaskProgress
                      ref={(handle) => trackTaskForm('add', handle)}
                      lines={lines}
                      removedLines={removedLines}
                      project={project}
                      timelineActivities={timelineActivities}
                      onApply={applyLine}
                    />
                  </View>
                  {lines.map((line, index) => (
                    <TaskProgressRow
                      // Web keys the rows by position too.
                      key={index}
                      line={line}
                      index={index}
                      lines={lines}
                      removedLines={removedLines}
                      project={project}
                      timelineActivities={timelineActivities}
                      onApply={applyLine}
                      onRemove={removeLine}
                      onMaterialsChange={changeMaterials}
                      formRef={(handle) => trackTaskForm(`row-${index}`, handle)}
                    />
                  ))}
                </KeyboardAwareScrollView>
              </TabPanel>
            </View>

            {/* ---------- Actions ---------- */}
            <View style={[styles.footer, { borderColor: palette.divider }]}>
              <Button onPress={onClose}>{f.buttons.cancel}</Button>
              {activeTab === 'description' ? (
                <Button mode="outlined" onPress={() => selectTab('tasksProgress')}>
                  {f.buttons.next}
                </Button>
              ) : (
                <Button
                  mode="contained"
                  loading={pending}
                  disabled={pending}
                  onPress={() => void submit(false)}
                >
                  {f.buttons.submit}
                </Button>
              )}
            </View>
          </SafeAreaView>

          <Snackbar
            visible={!!errorMessage}
            onDismiss={() => setErrorMessage('')}
            duration={4000}
            style={{ backgroundColor: palette.error }}
          >
            {errorMessage}
          </Snackbar>
        </Modal>
      </Portal>

      {/* ---------- Unsaved line warning ---------- */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.warningTitle}>
            <Dialog.Title style={styles.flex}>{f.dialogs.unsavedChanges}</Dialog.Title>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={tips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text>{f.dialogs.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.warningActions}>
            <Button onPress={() => setShowWarning(false)}>{f.buttons.returnAndAdd}</Button>
            <Button
              textColor={palette.secondary}
              loading={pending}
              disabled={pending}
              onPress={() => void submit(true)}
            >
              {f.buttons.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

// Like the profile's tabs: a hidden tab keeps its size and state but moves off screen and ignores
// touches and screen readers.
function TabPanel({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.panel]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <View collapsable={false} style={visible ? styles.flex : styles.offscreen}>
        {children}
      </View>
    </View>
  );
}

const OFFSCREEN = 30000;

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  panel: { overflow: 'hidden' },
  offscreen: { flex: 1, top: OFFSCREEN },
  descriptionPanel: { flex: 1, padding: 12 },
  tasksContent: { padding: 12, paddingBottom: 32 },
  addForm: { marginBottom: 12 },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  warningTitle: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  warningActions: { flexWrap: 'wrap' },
});
