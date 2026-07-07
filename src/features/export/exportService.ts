import { saveAs } from 'file-saver';
import type { ErrorGroup, ExportOptions } from '@/types/log.types';
import { format } from 'date-fns';

const EXPORT_DATE = () => format(new Date(), 'yyyy-MM-dd_HH-mm');

// ─── CSV Export ───────────────────────────────────────────────────────────────

export function exportCSV(groups: ErrorGroup[], options: ExportOptions): void {
  const headers = [
    'Group ID', 'Title', 'Severity', 'Count', 'First Seen', 'Last Seen',
    'Source Files', 'AI Description', 'AI Root Cause', 'AI Solutions',
  ];

  const rows = groups
    .filter((g) => options.severityFilter.includes(g.severity))
    .map((g) => [
      g.id,
      `"${g.title.replace(/"/g, '""')}"`,
      g.severity,
      g.count,
      g.firstSeen ? new Date(g.firstSeen).toISOString() : '',
      g.lastSeen ? new Date(g.lastSeen).toISOString() : '',
      `"${g.sourceFiles.join('; ')}"`,
      options.includeAnalysis && g.analysis ? `"${g.analysis.description.replace(/"/g, '""')}"` : '',
      options.includeAnalysis && g.analysis ? `"${g.analysis.rootCause.replace(/"/g, '""')}"` : '',
      options.includeAnalysis && g.analysis ? `"${g.analysis.solutions.join(' | ').replace(/"/g, '""')}"` : '',
    ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  saveAs(blob, `log-insight-${EXPORT_DATE()}.csv`);
}

// ─── XML Export ───────────────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportXML(groups: ErrorGroup[], options: ExportOptions): void {
  const filtered = groups.filter((g) => options.severityFilter.includes(g.severity));

  const xmlParts: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<LogInsightReport generated="${new Date().toISOString()}" totalGroups="${filtered.length}">`,
  ];

  for (const g of filtered) {
    xmlParts.push(`  <ErrorGroup id="${g.id}" severity="${g.severity}" count="${g.count}">`);
    xmlParts.push(`    <Title>${escapeXml(g.title)}</Title>`);
    xmlParts.push(`    <Template>${escapeXml(g.template)}</Template>`);
    if (g.firstSeen) xmlParts.push(`    <FirstSeen>${new Date(g.firstSeen).toISOString()}</FirstSeen>`);
    if (g.lastSeen) xmlParts.push(`    <LastSeen>${new Date(g.lastSeen).toISOString()}</LastSeen>`);
    xmlParts.push(`    <SourceFiles>`);
    for (const f of g.sourceFiles) {
      xmlParts.push(`      <File>${escapeXml(f)}</File>`);
    }
    xmlParts.push(`    </SourceFiles>`);

    if (options.includeAnalysis && g.analysis) {
      const a = g.analysis;
      xmlParts.push(`    <Analysis provider="${a.provider}">`);
      xmlParts.push(`      <Description>${escapeXml(a.description)}</Description>`);
      xmlParts.push(`      <Impact>${escapeXml(a.impact)}</Impact>`);
      xmlParts.push(`      <RootCause>${escapeXml(a.rootCause)}</RootCause>`);
      xmlParts.push(`      <Solutions>`);
      for (const s of a.solutions) {
        xmlParts.push(`        <Step>${escapeXml(s)}</Step>`);
      }
      xmlParts.push(`      </Solutions>`);
      xmlParts.push(`    </Analysis>`);
    }

    if (options.includeRawLogs) {
      xmlParts.push(`    <SampleEntries>`);
      for (const e of g.entries.slice(0, 3)) {
        xmlParts.push(`      <Entry severity="${e.severity}">${escapeXml(e.raw.slice(0, 500))}</Entry>`);
      }
      xmlParts.push(`    </SampleEntries>`);
    }

    xmlParts.push(`  </ErrorGroup>`);
  }

  xmlParts.push('</LogInsightReport>');

  const xml = xmlParts.join('\n');
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  saveAs(blob, `log-insight-${EXPORT_DATE()}.xml`);
}

// ─── HTML Export ──────────────────────────────────────────────────────────────

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
  info: '#3b82f6',
};

export function exportHTML(groups: ErrorGroup[], options: ExportOptions): void {
  const filtered = groups.filter((g) => options.severityFilter.includes(g.severity));

  const groupsHTML = filtered.map((g) => {
    const color = SEVERITY_COLORS[g.severity] ?? '#6366f1';
    const analysisHTML = options.includeAnalysis && g.analysis
      ? `
        <div class="analysis">
          <h4>🤖 AI Analysis</h4>
          <p><strong>Description:</strong> ${g.analysis.description}</p>
          <p><strong>Impact:</strong> ${g.analysis.impact}</p>
          <p><strong>Root Cause:</strong> ${g.analysis.rootCause}</p>
          <div class="solutions">
            <strong>Solutions:</strong>
            <ol>${g.analysis.solutions.map((s) => `<li>${s}</li>`).join('')}</ol>
          </div>
        </div>`
      : '';

    const samplesHTML = options.includeRawLogs
      ? `<pre class="raw-logs">${g.entries.slice(0, 5).map((e) => escapeXml(e.raw.slice(0, 300))).join('\n')}</pre>`
      : '';

    return `
      <div class="error-group" style="border-left: 4px solid ${color}">
        <div class="group-header">
          <span class="badge" style="background: ${color}20; color: ${color}; border: 1px solid ${color}40">${g.severity.toUpperCase()}</span>
          <span class="count">${g.count}×</span>
          <h3>${escapeXml(g.title)}</h3>
        </div>
        <div class="meta">
          <span>📁 ${g.sourceFiles.join(', ')}</span>
          ${g.firstSeen ? `<span>🕐 First: ${new Date(g.firstSeen).toLocaleString()}</span>` : ''}
          ${g.lastSeen ? `<span>🕐 Last: ${new Date(g.lastSeen).toLocaleString()}</span>` : ''}
        </div>
        ${analysisHTML}
        ${samplesHTML}
      </div>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Log Insight Report — ${new Date().toLocaleDateString()}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; background: #0a0a0f; color: #e2e8f0; padding: 2rem; }
    h1 { font-size: 1.75rem; margin-bottom: 0.5rem; background: linear-gradient(135deg, #818cf8, #c4b5fd); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
    .meta-header { color: #64748b; margin-bottom: 2rem; font-size: 0.875rem; }
    .error-group { background: #13131f; border-radius: 0.75rem; padding: 1.25rem; margin-bottom: 1rem; }
    .group-header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
    .group-header h3 { font-size: 0.95rem; font-weight: 600; flex: 1; }
    .badge { padding: 0.2rem 0.6rem; border-radius: 0.375rem; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.05em; }
    .count { background: rgba(255,255,255,0.05); padding: 0.2rem 0.5rem; border-radius: 0.375rem; font-size: 0.8rem; font-weight: 700; color: #94a3b8; }
    .meta { display: flex; gap: 1rem; font-size: 0.8rem; color: #64748b; margin-bottom: 0.75rem; flex-wrap: wrap; }
    .analysis { background: rgba(99,102,241,0.05); border: 1px solid rgba(99,102,241,0.15); border-radius: 0.5rem; padding: 1rem; margin-top: 0.75rem; }
    .analysis h4 { font-size: 0.85rem; color: #818cf8; margin-bottom: 0.5rem; }
    .analysis p { font-size: 0.85rem; color: #cbd5e1; margin-bottom: 0.4rem; line-height: 1.5; }
    .solutions ol { padding-left: 1.25rem; margin-top: 0.25rem; }
    .solutions li { font-size: 0.85rem; color: #cbd5e1; margin-bottom: 0.25rem; line-height: 1.5; }
    .raw-logs { background: #0f0f1a; border: 1px solid rgba(255,255,255,0.05); border-radius: 0.375rem; padding: 0.75rem; margin-top: 0.75rem; font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; color: #94a3b8; overflow-x: auto; white-space: pre-wrap; word-break: break-all; }
  </style>
</head>
<body>
  <h1>🔍 Log Insight Report</h1>
  <div class="meta-header">
    Generated: ${new Date().toLocaleString()} · ${filtered.length} error groups · Powered by AI Log Insight Dashboard
  </div>
  ${groupsHTML}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  saveAs(blob, `log-insight-${EXPORT_DATE()}.html`);
}
