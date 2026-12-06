import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import engineeringSkillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Language, ThemeMode } from '../types/proptech';
import { CheckIcon, CloseIcon, CopyIcon, KinetixMark } from './Icons';

export interface ProjectDocEntry {
  readonly id: string;
  readonly index: 0 | 1 | 2 | 3;
  readonly fileName: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly content: string;
}

export const PROJECT_DOCS_ENTRIES: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    fileName: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    titleVi: 'Tổng Quan Dự Án & Thế Giới Sống Động',
    titleEn: 'Project Overview & Living World',
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    index: 1,
    fileName: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    titleVi: 'Hướng Dẫn Tương Tác & Quy Trình',
    titleEn: 'Interactive User Guide & Workflows',
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: 2,
    fileName: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Architecture',
    titleVi: 'Công Nghệ Bên Trong & Kiến Trúc',
    titleEn: 'Tech Stack, 3D Runtime & Architecture',
    content: techArchDoc,
  },
  {
    id: 'engineering-skills',
    index: 3,
    fileName: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Skills',
    titleVi: 'Ma Trận Kỹ Năng Kỹ Thuật',
    titleEn: 'Engineering Skills Matrix',
    content: engineeringSkillsDoc,
  },
] as const;

export interface MarkdownSectionAnchor {
  readonly id: string;
  readonly level: 2 | 3;
  readonly text: string;
}

type MarkdownBlock =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; text: string; anchorId: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'blockquote'; lines: string[] }
  | { kind: 'hr' }
  | { kind: 'code'; language: string; code: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'table'; headers: string[]; rows: string[][] };

function slugifyHeading(text: string, fallbackIndex: number): string {
  const clean = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean ? `doc-sec-${clean}` : `doc-sec-${fallbackIndex}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

export function parseMarkdownDocument(raw: string): {
  blocks: MarkdownBlock[];
  sections: MarkdownSectionAnchor[];
} {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const sections: MarkdownSectionAnchor[] = [];
  const seenAnchors = new Map<string, number>();

  const makeUniqueAnchor = (text: string, idx: number): string => {
    const base = slugifyHeading(text, idx);
    const count = seenAnchors.get(base) ?? 0;
    seenAnchors.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) {
      blocks.push({ kind: 'hr' });
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      const anchorId = makeUniqueAnchor(text, i);
      blocks.push({ kind: 'heading', level, text, anchorId });
      if (level === 2 || level === 3) {
        sections.push({ id: anchorId, level, text: text.replace(/`/g, '') });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ kind: 'blockquote', lines: quoteLines });
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(lines[i]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^[-*]\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^[-*]\s+/, ''));
          i += 1;
        } else if (cur.startsWith('  ') && curTrim && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${curTrim}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^\d+\.\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^\d+\.\s+/, ''));
          i += 1;
        } else if (/^\s{2,}[-*]\s+/.test(cur) && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} — ${curTrim.replace(/^[-*]\s+/, '')}`;
          i += 1;
        } else if (cur.startsWith('  ') && curTrim && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${curTrim}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    // Paragraph (merge consecutive plain lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const nextTrim = lines[i].trim();
      if (
        !nextTrim ||
        nextTrim.startsWith('#') ||
        nextTrim.startsWith('```') ||
        nextTrim.startsWith('>') ||
        /^-{3,}$/.test(nextTrim) ||
        /^[-*]\s+/.test(nextTrim) ||
        /^\d+\.\s+/.test(nextTrim) ||
        (nextTrim.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nextTrim);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, sections };
}

/**
 * Zero-XSS Pure React JSX inline Markdown renderer:
 * Supports inline `code`, **bold**, and *italic* using strictly safe React elements.
 */
function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(text);
  let partIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const tokenKey = `${keyPrefix}-${partIdx}`;
    partIdx += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={tokenKey}
          className="font-mono-tabular rounded-xs border px-1.5 py-0.5 text-[0.84em] font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-heading)',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={tokenKey} className="font-semibold" style={{ color: 'var(--text-heading)' }}>
          {renderInlineMarkdown(token.slice(2, -2), `${tokenKey}-b`)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={tokenKey} className="italic" style={{ color: 'var(--text-secondary)' }}>
          {renderInlineMarkdown(token.slice(1, -1), `${tokenKey}-i`)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    match = tokenRegex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export interface ProjectDocsDrawerProps {
  isOpen?: boolean;
  onClose?: () => void;
  lang?: Language;
  theme?: ThemeMode;
  hideLauncher?: boolean;
  initialTabIndex?: 0 | 1 | 2 | 3;
}

export const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({
  isOpen: controlledOpen,
  onClose,
  lang = 'en',
  hideLauncher = false,
  initialTabIndex = 0,
}) => {
  const isControlled = typeof controlledOpen === 'boolean';
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeTabIndex, setActiveTabIndex] = useState<number>(initialTabIndex);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const open = isControlled ? controlledOpen : internalOpen;
  const isVi = lang === 'vi';

  const closeDrawer = useCallback(() => {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalOpen(false);
    }
  }, [isControlled, onClose]);

  const openDrawer = useCallback(() => {
    if (!isControlled) {
      setInternalOpen(true);
    }
  }, [isControlled]);

  // Pause background WebGL when Docs Reader opens (0% GPU while reading!)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.dispatchEvent(
      new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: open } })
    );
    return () => {
      if (open) {
        window.dispatchEvent(
          new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } })
        );
      }
    };
  }, [open]);

  // Escape key to close
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeDrawer]);

  const activeDoc = PROJECT_DOCS_ENTRIES[activeTabIndex] ?? PROJECT_DOCS_ENTRIES[0];

  const parsed = useMemo(
    () => parseMarkdownDocument(activeDoc.content),
    [activeDoc.content]
  );

  const handleSelectTab = (idx: number) => {
    setActiveTabIndex(idx);
    setCopiedId(null);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeDoc.content);
        setCopiedId(activeDoc.id);
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === activeDoc.id ? null : prev));
        }, 1800);
      }
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleJumpAnchor = (anchorId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${CSS.escape(anchorId)}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {!hideLauncher && (
        <button
          type="button"
          onClick={openDrawer}
          data-testid="project-docs-launcher"
          aria-label={isVi ? 'Mở Tài Liệu Dự Án' : 'Open Project Docs & Architecture'}
          className="no-print hud-glass fixed right-4 bottom-4 z-30 inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.08em] uppercase shadow-xl transition-colors hover:border-[#E4BD6F]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#E4BD6F]" />
          <span>{isVi ? 'Tài Liệu Dự Án' : 'Docs & Tech'}</span>
        </button>
      )}

      {open && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6"
          style={{ backgroundColor: 'var(--backdrop-veil)' }}
          role="dialog"
          aria-modal="true"
          aria-label={isVi ? 'Hồ Sơ Tài Liệu Kỹ Thuật Dự Án' : 'Project Engineering Dossier & Docs'}
          data-testid="project-docs-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <div
            className="flex h-[92vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-sm border shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-primary)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {/* Top Editorial Masthead */}
            <div
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5"
              style={{
                backgroundColor: 'var(--masthead-bg)',
                borderColor: 'var(--masthead-border)',
                color: 'var(--masthead-ink)',
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border"
                  style={{
                    borderColor: 'var(--hud-border)',
                    backgroundColor: 'rgba(212, 175, 102, 0.14)',
                    color: 'var(--hud-gold)',
                  }}
                >
                  <KinetixMark className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.18em] text-[#E4BD6F] uppercase">
                    THE KINETIX THU THIEM v6.0 · {activeDoc.fileName}
                  </div>
                  <h2 className="font-display truncate text-base font-semibold text-[#FAF8F4] sm:text-lg">
                    {isVi ? activeDoc.titleVi : activeDoc.titleEn}
                  </h2>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  data-testid="project-docs-copy-btn"
                  className="font-mono-tabular inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors hover:border-[#E4BD6F]"
                  style={{
                    borderColor:
                      copiedId === activeDoc.id
                        ? 'rgba(52, 211, 153, 0.6)'
                        : 'rgba(255,255,255,0.2)',
                    backgroundColor:
                      copiedId === activeDoc.id
                        ? 'rgba(16, 185, 129, 0.2)'
                        : 'rgba(255,255,255,0.05)',
                    color: copiedId === activeDoc.id ? '#6EE7B7' : '#F8F5EE',
                  }}
                >
                  {copiedId === activeDoc.id ? (
                    <CheckIcon className="h-3.5 w-3.5" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5 text-[#E4BD6F]" />
                  )}
                  <span>
                    {copiedId === activeDoc.id
                      ? isVi
                        ? 'Đã Chép'
                        : 'Copied'
                      : isVi
                        ? 'Chép Markdown'
                        : 'Copy MD'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={closeDrawer}
                  data-testid="project-docs-close-btn"
                  aria-label={isVi ? 'Đóng trình đọc tài liệu' : 'Close documentation reader'}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[#FAF8F4] transition-colors hover:border-[#E4BD6F]"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 4 Standalone Markdown Document Tabs */}
            <div
              className="flex shrink-0 flex-wrap items-center gap-1.5 border-b px-4 py-2 sm:px-5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
              role="tablist"
              aria-label={isVi ? 'Danh mục tài liệu kỹ thuật' : 'Documentation chapters'}
            >
              {PROJECT_DOCS_ENTRIES.map((doc) => {
                const isActive = doc.index === activeTabIndex;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`project-docs-tab-${doc.index}`}
                    onClick={() => handleSelectTab(doc.index)}
                    className="font-mono-tabular cursor-pointer rounded-sm border px-2.5 py-1.5 text-[10.5px] font-semibold tracking-[0.06em] uppercase transition-colors sm:px-3"
                    style={{
                      borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: isActive ? 'var(--cta-bg)' : 'var(--bg-secondary)',
                      color: isActive ? 'var(--cta-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {isVi ? doc.tabLabelVi : doc.tabLabelEn}
                  </button>
                );
              })}

              <span
                className="font-mono-tabular ml-auto hidden text-[9.5px] font-medium uppercase md:inline"
                style={{ color: 'var(--text-muted)' }}
              >
                {isVi ? 'WEBGL NỀN ĐANG TẠM DỪNG (0% GPU)' : 'BG WEBGL PAUSED (0% GPU)'}
              </span>
            </div>

            {/* Body: Quick Section Jump Sidebar + Scrollable Markdown Reading Pane */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[248px_1fr]">
              {/* Left Outline Sidebar (Desktop) */}
              <aside
                className="scroll-contain hidden flex-col justify-between overflow-y-auto border-r p-4 lg:flex"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div>
                  <div
                    className="font-mono-tabular text-[9.5px] font-bold tracking-[0.16em] uppercase"
                    style={{ color: 'var(--accent)' }}
                  >
                    {isVi ? 'Mục Lục Nhanh' : 'Quick Section Jump'}
                  </div>
                  <nav className="mt-2.5 space-y-1" aria-label="Document sections">
                    {parsed.sections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => handleJumpAnchor(sec.id)}
                        className={`block w-full cursor-pointer rounded-sm px-2 py-1.5 text-left text-[11.5px] leading-snug transition-colors hover:underline ${
                          sec.level === 3 ? 'pl-4 text-[10.5px]' : 'font-medium'
                        }`}
                        style={{
                          color:
                            sec.level === 2 ? 'var(--text-heading)' : 'var(--text-secondary)',
                        }}
                      >
                        {sec.text}
                      </button>
                    ))}
                  </nav>
                </div>

                <div
                  className="mt-6 rounded-sm border p-3 text-[10.5px]"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div
                    className="font-mono-tabular text-[9px] font-bold tracking-[0.14em] uppercase"
                    style={{ color: 'var(--accent)' }}
                  >
                    {isVi ? 'Nguồn Tài Liệu' : 'Source Artifact'}
                  </div>
                  <div
                    className="font-mono-tabular mt-1 break-all text-[10px] font-semibold"
                    style={{ color: 'var(--text-heading)' }}
                  >
                    {activeDoc.fileName}
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                    {parsed.sections.length} {isVi ? 'mục' : 'sections'} ·{' '}
                    {(activeDoc.content.length / 1024).toFixed(1)} kB · Pure JSX
                  </div>
                </div>
              </aside>

              {/* Right Editorial Reading Pane */}
              <article
                ref={scrollContainerRef}
                data-testid="project-docs-content"
                className="scroll-contain min-h-0 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6"
                style={{ backgroundColor: 'var(--bg-primary)' }}
              >
                <div className="mx-auto max-w-[820px] space-y-4">
                  {parsed.blocks.map((block, idx) => {
                    const key = `${activeDoc.id}-blk-${idx}`;

                    if (block.kind === 'heading') {
                      if (block.level === 1) {
                        return (
                          <h1
                            key={key}
                            id={block.anchorId}
                            className="font-display border-b pb-3 text-2xl leading-tight font-semibold sm:text-3xl"
                            style={{
                              color: 'var(--text-heading)',
                              borderColor: 'var(--border-strong)',
                            }}
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h1>
                        );
                      }
                      if (block.level === 2) {
                        return (
                          <h2
                            key={key}
                            id={block.anchorId}
                            className="font-display scroll-mt-4 border-b pt-4 pb-1.5 text-xl font-semibold sm:text-2xl"
                            style={{
                              color: 'var(--text-heading)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h2>
                        );
                      }
                      if (block.level === 3) {
                        return (
                          <h3
                            key={key}
                            id={block.anchorId}
                            className="scroll-mt-4 pt-2 text-sm font-bold tracking-[0.04em] uppercase"
                            style={{ color: 'var(--accent)' }}
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h3>
                        );
                      }
                      return (
                        <h4
                          key={key}
                          id={block.anchorId}
                          className="pt-1 text-xs font-bold tracking-[0.06em] uppercase"
                          style={{ color: 'var(--text-heading)' }}
                        >
                          {renderInlineMarkdown(block.text, key)}
                        </h4>
                      );
                    }

                    if (block.kind === 'hr') {
                      return (
                        <hr
                          key={key}
                          className="my-4 border-t"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                      );
                    }

                    if (block.kind === 'blockquote') {
                      return (
                        <blockquote
                          key={key}
                          className="space-y-1.5 rounded-r-sm border-l-3 px-4 py-3 text-[13px] leading-relaxed"
                          style={{
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {block.lines.map((line, lIdx) => (
                            <p key={`${key}-q-${lIdx}`}>
                              {renderInlineMarkdown(line, `${key}-q-${lIdx}`)}
                            </p>
                          ))}
                        </blockquote>
                      );
                    }

                    if (block.kind === 'code') {
                      return (
                        <div
                          key={key}
                          className="overflow-hidden rounded-sm border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: '#0B1628',
                          }}
                        >
                          <div
                            className="font-mono-tabular border-b px-3 py-1 text-[9.5px] font-semibold tracking-[0.14em] text-[#E4BD6F] uppercase"
                            style={{ borderColor: 'rgba(228, 189, 111, 0.22)' }}
                          >
                            {block.language}
                          </div>
                          <pre className="font-mono-tabular overflow-x-auto p-3.5 text-[11.5px] leading-relaxed text-[#E2E8F0]">
                            <code>{block.code}</code>
                          </pre>
                        </div>
                      );
                    }

                    if (block.kind === 'table') {
                      return (
                        <div
                          key={key}
                          className="overflow-x-auto rounded-sm border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-secondary)',
                          }}
                        >
                          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                            <thead>
                              <tr
                                style={{
                                  backgroundColor: 'var(--bg-elevated)',
                                  borderBottom: '1px solid var(--border-strong)',
                                }}
                              >
                                {block.headers.map((head, hIdx) => (
                                  <th
                                    key={`${key}-th-${hIdx}`}
                                    className="px-3 py-2.5 font-semibold"
                                    style={{ color: 'var(--text-heading)' }}
                                  >
                                    {renderInlineMarkdown(head, `${key}-th-${hIdx}`)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr
                                  key={`${key}-tr-${rIdx}`}
                                  className="editorial-table-row border-t"
                                  style={{ borderColor: 'var(--border-subtle)' }}
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={`${key}-td-${rIdx}-${cIdx}`}
                                      className="px-3 py-2.5 align-top leading-relaxed"
                                      style={{ color: 'var(--text-primary)' }}
                                    >
                                      {renderInlineMarkdown(cell, `${key}-td-${rIdx}-${cIdx}`)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }

                    if (block.kind === 'ul') {
                      return (
                        <ul
                          key={key}
                          className="list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {block.items.map((item, liIdx) => (
                            <li key={`${key}-li-${liIdx}`}>
                              {renderInlineMarkdown(item, `${key}-li-${liIdx}`)}
                            </li>
                          ))}
                        </ul>
                      );
                    }

                    if (block.kind === 'ol') {
                      return (
                        <ol
                          key={key}
                          className="list-decimal space-y-2 pl-5 text-[13.5px] leading-relaxed"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {block.items.map((item, liIdx) => (
                            <li key={`${key}-ol-${liIdx}`}>
                              {renderInlineMarkdown(item, `${key}-ol-${liIdx}`)}
                            </li>
                          ))}
                        </ol>
                      );
                    }

                    return (
                      <p
                        key={key}
                        className="text-[13.5px] leading-[1.72]"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {renderInlineMarkdown(block.text, key)}
                      </p>
                    );
                  })}
                </div>
              </article>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ProjectDocsDrawer;
