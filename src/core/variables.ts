const PATTERN = /\{([^{}\n]{1,20})\}/g;

export type Segment = { text: string; variable?: string };

export function splitPrompt(body: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of body.matchAll(PATTERN)) {
    const name = match[1].trim();
    if (!name) continue;
    if (match.index > last) segments.push({ text: body.slice(last, match.index) });
    segments.push({ text: match[0], variable: name });
    last = match.index + match[0].length;
  }
  if (last < body.length) segments.push({ text: body.slice(last) });
  return segments;
}

export function variableNames(body: string): string[] {
  return [...new Set(splitPrompt(body).flatMap((s) => (s.variable ? [s.variable] : [])))];
}

/** 沒填的欄位保留原本的 {名稱}。 */
export function fillPrompt(body: string, values: Record<string, string>): string {
  return splitPrompt(body)
    .map((s) => (s.variable && Object.hasOwn(values, s.variable) && values[s.variable].trim()) || s.text)
    .join('');
}
