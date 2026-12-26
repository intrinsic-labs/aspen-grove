// Capture the settled slot exactly enough to prove a sibling round trip restores
// it, while allowing platform-specific whitespace wrapping.
var text = String(maestro.copiedText);
var start = text.indexOf('The snow fell');
if (start >= 0) text = text.slice(start);
var words = text.trim().split(/\s+/).filter(Boolean);
var escaped = words.map(function (word) {
  return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
});
output.settledBuffer = escaped.length
  ? '^' + escaped.join('[\\s\\S]*') + '$'
  : 'no settled buffer text copied';
