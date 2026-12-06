import { describe, expect, it } from 'vitest';
import overviewRaw from '../../../docs/01-project-overview.md?raw';
import userGuideRaw from '../../../docs/02-user-guide.md?raw';
import techArchRaw from '../../../docs/03-tech-architecture.md?raw';
import engineeringSkillsRaw from '../../../docs/04-engineering-skills.md?raw';
import drawerSourceRaw from '../ProjectDocsDrawer.tsx?raw';
import {
  PROJECT_DOCS_ENTRIES,
  parseMarkdownDocument,
} from '../ProjectDocsDrawer';

const FORBIDDEN_EMOJI_AND_DINGBAT_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const FORBIDDEN_RAW_HTML_INJECTION_RE =
  /<\s*(script|iframe|object|embed|style|form)\b|on(error|load|click|mouseover)\s*=|javascript:/i;

describe('ProjectDocsDrawer & 4-File Bilingual Engineering Dossier', () => {
  it('loads all 4 standalone markdown docs non-empty and matches direct raw imports', () => {
    expect(PROJECT_DOCS_ENTRIES).toHaveLength(4);

    const expectedDocs = [
      { fileName: 'docs/01-project-overview.md', raw: overviewRaw },
      { fileName: 'docs/02-user-guide.md', raw: userGuideRaw },
      { fileName: 'docs/03-tech-architecture.md', raw: techArchRaw },
      { fileName: 'docs/04-engineering-skills.md', raw: engineeringSkillsRaw },
    ];

    PROJECT_DOCS_ENTRIES.forEach((doc, idx) => {
      expect(doc.index).toBe(idx);
      expect(doc.fileName).toBe(expectedDocs[idx].fileName);
      expect(doc.content.trim().length).toBeGreaterThan(2000);
      expect(doc.content).toBe(expectedDocs[idx].raw);
    });
  });

  it('contains grounded factual sections across Overview, User Guide, Architecture & Skills', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS_ENTRIES;

    // 01 Overview
    expect(overview.content).toContain('The Kinetix Thu Thiem');
    expect(overview.content).toContain('Wave 18');
    expect(overview.content).toContain('eVTOL');
    expect(overview.content).toContain('Sky-Concierge');
    expect(overview.content).toContain('36');

    // 02 User Guide: Helipad Choreography, IRR & Escrow 409 flows
    expect(guide.content).toContain('Sky Approach');
    expect(guide.content).toContain('Helipad Touchdown');
    expect(guide.content).toContain('VIP Boarding');
    expect(guide.content).toContain('Departure Climb');
    expect(guide.content).toContain('Newton-Raphson IRR');
    expect(guide.content).toContain('HTTP 409');
    expect(guide.content).toContain('Idempotency-Key');

    // 03 Tech Architecture: Exact stack, 0 PointLights, SwiftShader, OWASP CSP
    expect(arch.content).toContain('19.0.0');
    expect(arch.content).toContain('0.187.0');
    expect(arch.content).toContain('.NET 10');
    expect(arch.content).toContain('PointLight');
    expect(arch.content).toContain('balanced-swiftshader');
    expect(arch.content).toContain('tvt:pause-bg-webgl');
    expect(arch.content).toContain('Content Security Policy');

    // 04 Engineering Skills Matrix
    expect(skills.content).toContain('Solution Architect');
    expect(skills.content).toContain('Golden Vectors');
    expect(skills.content).toContain('Kay-Kajiya');
    expect(skills.content).toContain('StudioStageRuntime');
  });

  it('parses all 4 markdown docs into structured blocks and section anchors cleanly', () => {
    for (const doc of PROJECT_DOCS_ENTRIES) {
      const parsed = parseMarkdownDocument(doc.content);
      expect(parsed.blocks.length).toBeGreaterThan(10);
      expect(parsed.sections.length).toBeGreaterThanOrEqual(3);
      expect(parsed.blocks.some((b) => b.kind === 'heading' && b.level === 1)).toBe(true);
      expect(parsed.blocks.some((b) => b.kind === 'table')).toBe(true);
    }
  });

  it('contains zero UI emojis, zero dingbats, and zero raw HTML injection tags in docs and reader component', () => {
    for (const doc of PROJECT_DOCS_ENTRIES) {
      expect(FORBIDDEN_EMOJI_AND_DINGBAT_RE.test(doc.content)).toBe(false);
      expect(FORBIDDEN_RAW_HTML_INJECTION_RE.test(doc.content)).toBe(false);
    }

    expect(FORBIDDEN_EMOJI_AND_DINGBAT_RE.test(drawerSourceRaw)).toBe(false);
    expect(drawerSourceRaw).not.toContain('dangerouslySetInnerHTML');
    expect(drawerSourceRaw).not.toContain('innerHTML');
    expect(drawerSourceRaw).not.toMatch(/\beval\s*\(/);
    expect(drawerSourceRaw).toContain('tvt:pause-bg-webgl');
  });
});
