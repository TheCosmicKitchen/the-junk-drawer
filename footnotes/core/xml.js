// A small XML reader, enough for GPX and TCX: elements, attributes and text. It runs the same in the
// browser and in Node (no DOMParser, no dependency). Namespace prefixes are dropped, so
// `gpxtpx:hr` and `ns3:hr` are both just `hr`.
//
// parseXml(text) -> { name, attrs, children, text }   (the document element)
// Helpers: child(el, name), children(el, name), find(el, name) (first descendant), findAll(el, name).

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = s => s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const local = n => n.slice(n.indexOf(':') + 1);

export function parseXml(text) {
  const root = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const lt = text.indexOf('<', i);
    const top = stack[stack.length - 1];
    if (lt < 0) { top.text += decode(text.slice(i)); break; }
    if (lt > i) top.text += decode(text.slice(i, lt));
    if (text.startsWith('<!--', lt)) { i = end(text, '-->', lt); continue; }
    if (text.startsWith('<![CDATA[', lt)) {
      const e = text.indexOf(']]>', lt);
      if (e < 0) throw new Error('XML: unclosed CDATA');
      top.text += text.slice(lt + 9, e);
      i = e + 3; continue;
    }
    if (text[lt + 1] === '?' ) { i = end(text, '?>', lt); continue; }
    if (text[lt + 1] === '!') { i = end(text, '>', lt); continue; }   // DOCTYPE
    const gt = tagEnd(text, lt);
    if (text[lt + 1] === '/') {
      const name = local(text.slice(lt + 2, gt).trim());
      const at = stack.findLastIndex(e => e.name === name);
      if (at > 0) stack.length = at;   // a stray close tag is ignored
      i = gt + 1; continue;
    }
    const selfClose = text[gt - 1] === '/';
    const body = text.slice(lt + 1, selfClose ? gt - 1 : gt);
    const m = /^\s*([^\s/>]+)/.exec(body);
    if (!m) throw new Error('XML: bad tag at ' + lt);
    const el = { name: local(m[1]), attrs: {}, children: [], text: '' };
    const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    re.lastIndex = m[0].length;
    for (let a; (a = re.exec(body));) el.attrs[local(a[1])] = decode(a[3] ?? a[4]);
    top.children.push(el);
    if (!selfClose) stack.push(el);
    i = gt + 1;
  }
  const doc = root.children[0];
  if (!doc) throw new Error('XML: no document element');
  return doc;
}

function end(text, mark, from) {
  const e = text.indexOf(mark, from);
  if (e < 0) throw new Error('XML: unclosed ' + mark);
  return e + mark.length;
}

// The `>` that closes a tag, skipping any inside quoted attribute values.
function tagEnd(text, from) {
  let q = '';
  for (let i = from + 1; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') return i;
  }
  throw new Error('XML: unclosed tag');
}

export const child = (el, name) => el?.children.find(c => c.name === name) ?? null;
export const children = (el, name) => el ? el.children.filter(c => c.name === name) : [];
export const textOf = el => el ? el.text.trim() : '';

export function find(el, name) {
  if (!el) return null;
  for (const c of el.children) {
    if (c.name === name) return c;
    const f = find(c, name);
    if (f) return f;
  }
  return null;
}

export function findAll(el, name, out = []) {
  if (!el) return out;
  for (const c of el.children) {
    if (c.name === name) out.push(c);
    else findAll(c, name, out);
  }
  return out;
}
