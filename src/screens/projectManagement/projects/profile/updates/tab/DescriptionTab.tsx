// Port of live-repo projectManagement/projects/profile/updates/tab/DescriptionTab.tsx: the
// update's description in a rich-text editor.
// Web uses react-simple-wysiwyg's DefaultEditor. Mobile uses react-native-pell-rich-editor (a
// contenteditable page in a WebView) with a toolbar that mirrors web's: Undo, Redo | Bold,
// Italic, Underline, Strike through | Numbered list, Bullet list | Link, Clear formatting, HTML
// mode | Styles (Normal, Header 1, Header 2, Code). The HTML is kept as the editor writes it and
// saved the way web saves it (UpdatesForm sends description: [html]).
import React, { useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { RichEditor } from 'react-native-pell-rich-editor';
import { Button, Dialog, IconButton, Menu, Portal, TextInput } from 'react-native-paper';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';

const e = dictionary.projectManagement.updates.editor;

// ---------- Scripts run inside the editor page ----------
// RichEditor.command(js) runs `js` in the page. Messages the editor does not know reach
// RichEditor's onMessage prop.
const LINK_PROMPT = 'UPDATE_LINK_PROMPT';
const BLOCK_STYLE = 'UPDATE_BLOCK_STYLE';

// Sends the edited HTML the way the editor's own input handler does (CONTENT_CHANGE).
const POST_HTML = `window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'CONTENT_CHANGE', data: document.getElementById('content').innerHTML }));`;

// Web getSelectedNode(): the element holding the start of the selection.
const SELECTED_NODE = `var sel = document.getSelection(); var node = sel && sel.rangeCount ? sel.getRangeAt(0).startContainer.parentNode : null;`;

// Web Styles dropdown: shows the style whose block tag holds the selection.
const POST_BLOCK_STYLE = `${SELECTED_NODE} window.ReactNativeWebView.postMessage(JSON.stringify({ type: '${BLOCK_STYLE}', data: node ? node.nodeName : null }));`;

// Web BtnLink: inside a link it unlinks; otherwise it asks for the URL (window.prompt on web).
// The selection is kept so the link wraps it once the URL dialog closes.
const LINK_SCRIPT = `${SELECTED_NODE}
if (node && node.nodeName === 'A') {
  document.execCommand('unlink');
  ${POST_HTML}
} else {
  window.__updateLinkRange = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  window.ReactNativeWebView.postMessage(JSON.stringify({ type: '${LINK_PROMPT}' }));
}`;

const createLinkScript = (url: string) => `var range = window.__updateLinkRange;
window.__updateLinkRange = null;
if (range) { var sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(range); }
document.execCommand('createLink', false, ${JSON.stringify(url)});
${POST_HTML}`;

const formatBlockScript = (tag: string) => `document.execCommand('formatBlock', false, '<${tag}>');
${POST_HTML}
${POST_BLOCK_STYLE}`;

// ---------- Toolbar ----------
// The editor's own actions (RichEditor.sendAction(action, 'result')); `state` is the name the
// editor reports while the selection has that format (web queryCommandState).
type ToolbarButton = { action: string; icon: string; label: string; state?: string };

const HISTORY: ToolbarButton[] = [
  { action: 'undo', icon: 'undo', label: e.undo },
  { action: 'redo', icon: 'redo', label: e.redo },
];
const FORMATS: ToolbarButton[] = [
  { action: 'bold', icon: 'format-bold', label: e.bold, state: 'bold' },
  { action: 'italic', icon: 'format-italic', label: e.italic, state: 'italic' },
  { action: 'underline', icon: 'format-underline', label: e.underline, state: 'underline' },
  {
    action: 'strikeThrough',
    icon: 'format-strikethrough-variant',
    label: e.strikeThrough,
    state: 'strikeThrough',
  },
];
const LISTS: ToolbarButton[] = [
  {
    action: 'orderedList',
    icon: 'format-list-numbered',
    label: e.numberedList,
    state: 'orderedList',
  },
  {
    action: 'unorderedList',
    icon: 'format-list-bulleted',
    label: e.bulletList,
    state: 'unorderedList',
  },
];

// Web BtnStyles: formatBlock with these tags.
const BLOCK_STYLES = [
  { tag: 'DIV', label: e.normal },
  { tag: 'H1', label: e.header1 },
  { tag: 'H2', label: e.header2 },
  { tag: 'PRE', label: e.code },
];

export type DescriptionTabHandle = {
  // Closes the keyboard of the editor (a WebView, which Keyboard.dismiss() does not reach).
  dismissKeyboard: () => void;
};

type Props = {
  value: string | null;
  onChange: (html: string) => void;
  // The tab is on screen: only then does it move up with the keyboard.
  active: boolean;
  ref?: React.Ref<DescriptionTabHandle>;
};

export default function DescriptionTab({ value, onChange, active, ref }: Props) {
  const { palette, isDark } = useAppTheme();
  const editor = useRef<RichEditor | null>(null);

  // ---------- State ----------
  const [htmlMode, setHtmlMode] = useState(false);
  const [activeFormats, setActiveFormats] = useState<string[]>([]);
  const [blockStyle, setBlockStyle] = useState<string | null>(null);
  const [stylesOpen, setStylesOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    dismissKeyboard: () => {
      editor.current?.dismissKeyboard();
      Keyboard.dismiss();
    },
  }));

  // Each editor instance reports the formats of the selection to its toolbar listeners.
  const attachEditor = useCallback((instance: RichEditor | null) => {
    editor.current = instance;
    instance?.registerToolbar((items) => {
      setActiveFormats(items.map((item) => (typeof item === 'string' ? item : item.type)));
      instance.command(POST_BLOCK_STYLE);
    });
  }, []);

  // Web: the editor is white, or the paper colour with light links in dark mode.
  const editorStyle = useMemo(
    () => ({
      backgroundColor: isDark ? palette.paper : '#FFFFFF',
      color: palette.textPrimary,
      caretColor: palette.primary,
      placeholderColor: palette.textSecondary,
      contentCSSText: 'padding: 8px; font-size: 16px; line-height: 1.4;',
      cssText: isDark
        ? 'a { color: #4FC3F7 !important; text-decoration: underline; } pre { background: rgba(255, 255, 255, 0.08); }'
        : '',
    }),
    [isDark, palette]
  );

  // ---------- Toolbar actions ----------
  // Web buttons focus the editor first, then run the command on the selection.
  const runAction = (action: string) => {
    editor.current?.focusContentEditor();
    editor.current?.sendAction(action, 'result');
  };

  const runScript = (script: string) => {
    editor.current?.focusContentEditor();
    editor.current?.command(script);
  };

  const toggleHtmlMode = () => {
    editor.current?.dismissKeyboard();
    Keyboard.dismiss();
    setActiveFormats([]);
    setBlockStyle(null);
    setHtmlMode((current) => !current);
  };

  const closeLinkDialog = () => setLinkUrl(null);
  const applyLink = () => {
    const url = linkUrl;
    setLinkUrl(null);
    // Web: a cancelled or empty prompt creates no link.
    if (url) runScript(createLinkScript(url));
  };

  const onEditorMessage = (message: { type: string; data?: unknown }) => {
    if (message.type === LINK_PROMPT) setLinkUrl('');
    if (message.type === BLOCK_STYLE)
      setBlockStyle(typeof message.data === 'string' ? message.data : null);
  };

  const currentStyle = BLOCK_STYLES.find((style) => style.tag === blockStyle);

  const renderButtons = (buttons: ToolbarButton[]) =>
    buttons.map((button) => {
      const selected = !!button.state && activeFormats.includes(button.state);
      return (
        <IconButton
          key={button.action}
          icon={button.icon}
          size={20}
          selected={selected}
          accessibilityLabel={button.label}
          accessibilityState={{ selected }}
          onPress={() => runAction(button.action)}
        />
      );
    });

  const separator = <View style={[styles.separator, { backgroundColor: palette.divider }]} />;

  return (
    <KeyboardAvoidingView behavior="padding" automaticOffset enabled={active} style={styles.flex}>
      {/* ---------- Toolbar ---------- */}
      <View
        style={[styles.toolbar, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.toolbarContent}
          accessibilityRole="toolbar"
          accessibilityLabel={e.toolbar}
        >
          {/* Web hides every other button in HTML mode. */}
          {!htmlMode ? (
            <>
              {renderButtons(HISTORY)}
              {separator}
              {renderButtons(FORMATS)}
              {separator}
              {renderButtons(LISTS)}
              {separator}
              <IconButton
                icon="link-variant"
                size={20}
                accessibilityLabel={e.link}
                onPress={() => runScript(LINK_SCRIPT)}
              />
              <IconButton
                icon="format-clear"
                size={20}
                accessibilityLabel={e.clearFormatting}
                onPress={() => runAction('removeFormat')}
              />
            </>
          ) : null}
          <IconButton
            icon="code-tags"
            size={20}
            selected={htmlMode}
            accessibilityLabel={e.htmlMode}
            accessibilityState={{ selected: htmlMode }}
            onPress={toggleHtmlMode}
          />
          {!htmlMode ? (
            <>
              {separator}
              <Menu
                visible={stylesOpen}
                onDismiss={() => setStylesOpen(false)}
                anchor={
                  <Button
                    compact
                    icon="menu-down"
                    contentStyle={styles.stylesButton}
                    accessibilityLabel={e.styles}
                    onPress={() => setStylesOpen(true)}
                  >
                    {currentStyle?.label ?? e.styles}
                  </Button>
                }
              >
                {BLOCK_STYLES.map((style) => (
                  <Menu.Item
                    key={style.tag}
                    title={style.label}
                    trailingIcon={style.tag === blockStyle ? 'check' : undefined}
                    onPress={() => {
                      setStylesOpen(false);
                      runScript(formatBlockScript(style.tag));
                    }}
                  />
                ))}
              </Menu>
            </>
          ) : null}
        </ScrollView>
      </View>

      {/* ---------- Editor ---------- */}
      <View style={[styles.editorBox, { borderColor: palette.divider }]}>
        {htmlMode ? (
          // Web HTML mode: a plain text box holding the HTML itself.
          <TextInput
            mode="flat"
            multiline
            value={value ?? ''}
            onChangeText={onChange}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel={e.htmlMode}
            textAlignVertical="top"
            underlineColor="transparent"
            style={[styles.html, { backgroundColor: editorStyle.backgroundColor }]}
            contentStyle={styles.htmlContent}
          />
        ) : (
          <RichEditor
            // A new page when the theme changes: its colours are set when the page is built.
            key={isDark ? 'dark' : 'light'}
            ref={attachEditor}
            initialContentHTML={value ?? ''}
            onChange={onChange}
            onMessage={onEditorMessage}
            editorStyle={editorStyle}
            useContainer={false}
            autoCapitalize="sentences"
            style={[styles.flex, { backgroundColor: editorStyle.backgroundColor }]}
            accessibilityLabel={dictionary.projectManagement.updates.list.tabs.description}
          />
        )}
      </View>

      {/* ---------- Link URL (web window.prompt('URL')) ---------- */}
      <Portal>
        <Dialog visible={linkUrl !== null} onDismiss={closeLinkDialog}>
          <Dialog.Title>{e.url}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              value={linkUrl ?? ''}
              onChangeText={setLinkUrl}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel={e.url}
              onSubmitEditing={applyLink}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={closeLinkDialog}>{e.cancel}</Button>
            <Button onPress={applyLink}>{e.ok}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: { borderWidth: 1, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  toolbarContent: { alignItems: 'center', paddingHorizontal: 2 },
  separator: { width: 1, height: 22, marginHorizontal: 2 },
  stylesButton: { flexDirection: 'row-reverse' },
  // Web: the editor is at least 100px high; on a phone it fills the tab.
  editorBox: {
    flex: 1,
    minHeight: 100,
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    overflow: 'hidden',
  },
  html: { flex: 1 },
  htmlContent: {
    paddingTop: 8,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 14,
  },
});
