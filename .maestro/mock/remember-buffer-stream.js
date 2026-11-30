// Remember the visible slot without assuming which mock request reached the
// server first. Whitespace is flexible because native and WebView accessibility
// trees wrap the same document differently.
var text = String(maestro.copiedText);
var start = text.indexOf('The snow fell');
if (start >= 0) text = text.slice(start);
var words = text.trim().split(/\s+/).filter(Boolean);
var escaped = words.map(function (word) {
  return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
});
output.streamingBuffer = escaped.length
  ? escaped.join('[\\s\\S]*') + '[\\s\\S]*'
  : 'no streaming buffer text copied';
