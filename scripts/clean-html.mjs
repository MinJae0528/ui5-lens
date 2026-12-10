// 공식 설명 HTML 을 허용 태그만 남기도록 정리한다(빌드 단계). 브라우저의 src/security/sanitize.ts 와 별개인 1차 방어.
const ALLOWED = new Set(['code', 'b', 'strong', 'i', 'em', 'ul', 'ol', 'li', 'p', 'br', 'pre', 'a', 'h3', 'h4', 'table', 'tr', 'td', 'th', 'thead', 'tbody']);

export function cleanHtml(s, known) {
  if (!s) return '';
  s = s.replace(/\{@link\s+([^\s}]+)(?:\s+([^}]*))?\}/g, (_, target, label) => {
    const text = (label || target).replace(/^#/, '');
    const t = target.replace(/^module:/, '').replace(/\//g, '.');
    return known.has(t) ? `<a data-api="${t}">${text}</a>` : `<code>${text}</code>`;
  });
  // 금지 태그를 지운 자리에서 새 태그가 다시 조립될 수 있으므로(예: '<<x>img src=x onerror=...>'), 더 이상 바뀌지 않을 때까지 반복한다.
  let prev;
  do {
    prev = s;
    s = s.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g, (m, slash, tag, attrs) => {
      tag = tag.toLowerCase();
      if (!ALLOWED.has(tag)) return '';
      if (tag === 'a') {
        if (slash) return '</a>';
        const da = /data-api="([^"]+)"/.exec(attrs);
        if (da) return `<a data-api="${da[1]}">`;
        const href = /href="(https?:\/\/[^"]+)"/.exec(attrs);
        return href ? `<a href="${href[1]}" target="_blank" rel="noreferrer noopener">` : '<a>';
      }
      return `<${slash}${tag}>`;
    });
  } while (s !== prev);
  return s.trim();
}
