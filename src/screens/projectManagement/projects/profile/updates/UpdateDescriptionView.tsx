// Port of the description panel of live-repo projectManagement/projects/profile/updates/
// UpdatesListItem.jsx: the update's HTML (web dangerouslySetInnerHTML) in a white box, or the
// paper colour with light links in dark mode.
// Mobile shows it in a WebView sized to its content, so the list scrolls instead of the box.
// Links open in the phone's browser.
import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Colors = { background: string; text: string; link?: string };

// The HTML is parsed off-page first and loses what could run or move the page (scripts, meta
// refreshes, on* handlers, srcdoc frames and javascript: links), as dangerouslySetInnerHTML never
// runs scripts. The page then reports its height after every layout change.
function buildPage(html: string, colors: Colors) {
  // `<` is escaped so the HTML cannot close the script that holds it.
  const source = JSON.stringify(html).replace(/</g, '\\u003c');
  const linkCss = colors.link
    ? `a { color: ${colors.link} !important; text-decoration: underline; }`
    : '';
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
  html, body { margin: 0; padding: 0; background: ${colors.background}; }
  body {
    color: ${colors.text};
    font-family: -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 15px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  #content { padding: 8px; }
  img, video { max-width: 100%; height: auto; }
  pre { white-space: pre-wrap; }
  ${linkCss}
</style>
</head>
<body>
<div id="content"></div>
<script>
  (function () {
    var doc = new DOMParser().parseFromString(${source}, 'text/html');
    doc.querySelectorAll('script, meta, base, link').forEach(function (node) {
      node.remove();
    });
    doc.querySelectorAll('*').forEach(function (element) {
      Array.prototype.slice.call(element.attributes).forEach(function (attribute) {
        var name = attribute.name.toLowerCase();
        // Browsers skip spaces, tabs and newlines inside a URL scheme ("java&#9;script:").
        var value = attribute.value.replace(/[\\u0000-\\u0020]/g, '');
        if (name.indexOf('on') === 0 || name === 'srcdoc' || /^javascript:/i.test(value)) {
          element.removeAttribute(attribute.name);
        }
      });
    });
    var content = document.getElementById('content');
    content.innerHTML = doc.body.innerHTML;

    var last = 0;
    function postHeight() {
      var height = Math.ceil(content.getBoundingClientRect().height);
      if (height !== last) {
        last = height;
        window.ReactNativeWebView.postMessage(String(height));
      }
    }
    postHeight();
    window.addEventListener('load', postHeight);
    window.addEventListener('resize', postHeight);
    Array.prototype.forEach.call(document.images, function (image) {
      image.addEventListener('load', postHeight);
    });
    if (window.ResizeObserver) new ResizeObserver(postHeight).observe(content);
  })();
</script>
</body>
</html>`;
}

// Only taps on web, mail and phone links leave the page, to the phone's apps.
const EXTERNAL_LINK = /^(https?:|mailto:|tel:)/i;

export default function UpdateDescriptionView({ html }: { html: string }) {
  const { palette, isDark } = useAppTheme();
  const [height, setHeight] = useState(1);

  const colors: Colors = isDark
    ? { background: palette.paper, text: palette.textPrimary, link: '#4FC3F7' }
    : { background: '#FFFFFF', text: palette.textPrimary };
  const { background, text, link } = colors;
  const source = useMemo(
    () => ({ html: buildPage(html, { background, text, link }) }),
    [html, background, text, link]
  );

  const onMessage = (event: WebViewMessageEvent) => {
    const next = Number(event.nativeEvent.data);
    if (Number.isFinite(next) && next > 0) setHeight(next);
  };

  const onShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    // The page itself, and frames inside the description (web shows those too).
    if (request.url.startsWith('about:') || request.isTopFrame === false) return true;
    if (EXTERNAL_LINK.test(request.url)) void Linking.openURL(request.url).catch(() => undefined);
    return false;
  };

  return (
    <View style={[styles.box, { backgroundColor: background, height }]}>
      <WebView
        originWhitelist={['*']}
        source={source}
        scrollEnabled={false}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        setSupportMultipleWindows={false}
        showsVerticalScrollIndicator={false}
        // Android: a WebView in a list can crash while its screen animates without this.
        style={[styles.webView, { backgroundColor: background }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 6, overflow: 'hidden' },
  webView: { flex: 1, opacity: 0.99 },
});
