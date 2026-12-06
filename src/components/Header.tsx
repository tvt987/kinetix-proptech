import React, { useState } from 'react';
import type { CurrencyCode } from '../types/studioContract';
import type { Language, ThemeMode } from '../types/proptech';
import {
  CloseIcon,
  CompareIcon,
  DocumentIcon,
  KinetixMark,
  MoonIcon,
  SunIcon,
  VaultIcon,
} from './Icons';

export interface HeaderProps {
  lang: Language;
  setLang: (l: Language) => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  apiMode: 'live' | 'deterministic-twin';
  onProbeApiMode: () => void;
  compareCount: number;
  vaultCount: number;
  onOpenCompare: () => void;
  onOpenVault: () => void;
  onOpenDocs: () => void;
  onJumpSection: (id: string) => void;
}

const CURRENCIES: readonly CurrencyCode[] = ['VND', 'USD', 'SGD', 'EUR'];

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  currency,
  setCurrency,
  theme,
  toggleTheme,
  apiMode,
  onProbeApiMode,
  compareCount,
  vaultCount,
  onOpenCompare,
  onOpenVault,
  onOpenDocs,
  onJumpSection,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isVi = lang === 'vi';

  const navItems = [
    { id: 'tower-explorer', label: isVi ? 'Ma Trận 36 Căn' : '36-Unit Matrix' },
    { id: 'floorplan-studio', label: isVi ? 'CAD & Nội Thất' : 'CAD & Staging' },
    { id: 'sightline-lab', label: isVi ? 'Tầm Nhìn & Vi Khí Hậu' : 'Sightlines' },
    { id: 'mortgage-simulator', label: isVi ? '5 Ngân Hàng & IRR' : '5-Bank IRR' },
    { id: 'saigon-market', label: isVi ? 'Isochrone & So Sánh' : 'Isochrones' },
  ];

  return (
    <header
      className="no-print sticky top-0 z-40 border-b"
      style={{
        height: '56px',
        backgroundColor: 'var(--masthead-bg)',
        borderColor: 'var(--masthead-border)',
        color: 'var(--masthead-ink)',
      }}
    >
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Compact Brand Monogram */}
        <div className="flex min-w-0 items-center gap-2.5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onJumpSection('top');
            }}
            className="flex shrink-0 items-center gap-2 focus:outline-none"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-sm border"
              style={{
                borderColor: 'var(--hud-border)',
                backgroundColor: 'rgba(212, 175, 102, 0.14)',
                color: 'var(--hud-gold)',
              }}
            >
              <KinetixMark className="h-5 w-5" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-base font-semibold tracking-[0.16em] text-[#FAF8F4] sm:text-lg">
                THE KINETIX
              </span>
              <span className="font-mono-tabular text-[8.5px] font-medium tracking-[0.2em] text-[#E4BD6F] uppercase">
                THU THIEM v6.0
              </span>
            </div>
          </a>

          {/* API Mode Badge */}
          <button
            type="button"
            onClick={onProbeApiMode}
            data-testid="api-mode-badge"
            title={
              isVi
                ? 'Chế độ dữ liệu: Live .NET 10 API hoặc Deterministic Twin đồng nhất 100%'
                : 'Data engine mode: Live .NET 10 API or bit-exact Deterministic Twin'
            }
            className="font-mono-tabular hidden cursor-pointer items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[9px] font-semibold tracking-[0.1em] uppercase transition-colors hover:border-[#E4BD6F] xl:inline-flex"
            style={{
              borderColor:
                apiMode === 'live'
                  ? 'rgba(52, 211, 153, 0.5)'
                  : 'rgba(228, 189, 111, 0.38)',
              backgroundColor:
                apiMode === 'live'
                  ? 'rgba(16, 185, 129, 0.16)'
                  : 'rgba(228, 189, 111, 0.12)',
              color: apiMode === 'live' ? '#6EE7B7' : '#F3DC9B',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: apiMode === 'live' ? '#34D399' : '#E4BD6F' }}
            />
            <span>{apiMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}</span>
          </button>
        </div>

        {/* 5 Concise Workspace Anchors (Desktop) */}
        <nav className="hidden items-center gap-3.5 lg:flex xl:gap-5" aria-label="Workspace studios">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onJumpSection(item.id)}
              className="cursor-pointer whitespace-nowrap border-b border-transparent py-1 text-[10.5px] font-semibold tracking-[0.1em] text-[#E2E8F0] uppercase transition-colors hover:border-[#E4BD6F] hover:text-[#FAF8F4]"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right Controls: Currency, VI/EN, Theme, Compare, Vault */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* 4-Currency Toggle */}
          <div
            className="hidden items-center rounded-sm border p-0.5 md:flex"
            style={{
              borderColor: 'rgba(255,255,255,0.16)',
              backgroundColor: 'rgba(255,255,255,0.05)',
            }}
            role="group"
            aria-label="Currency"
          >
            {CURRENCIES.map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                data-testid={`currency-${cur}`}
                className="font-mono-tabular cursor-pointer rounded-sm px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors"
                style={{
                  backgroundColor: currency === cur ? '#E4BD6F' : 'transparent',
                  color: currency === cur ? '#0B1628' : '#CBD5E1',
                }}
              >
                {cur}
              </button>
            ))}
          </div>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'vi' : 'en')}
            data-testid="lang-toggle"
            className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors hover:border-[#E4BD6F]"
            style={{
              borderColor: 'rgba(255,255,255,0.18)',
              color: '#F8F5EE',
            }}
          >
            {lang === 'en' ? 'EN / VI' : 'VI / EN'}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="theme-toggle"
            aria-label={theme === 'dark' ? 'Switch to Daylight mode' : 'Switch to Midnight Salon mode'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border transition-colors hover:border-[#E4BD6F]"
            style={{
              borderColor: 'rgba(255,255,255,0.18)',
              color: '#E4BD6F',
            }}
          >
            {theme === 'dark' ? <SunIcon className="h-3.5 w-3.5" /> : <MoonIcon className="h-3.5 w-3.5" />}
          </button>

          {/* Compare Pill */}
          <button
            type="button"
            onClick={onOpenCompare}
            data-testid="open-compare-btn"
            className="hidden cursor-pointer items-center gap-1.5 rounded-sm border px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors hover:border-[#E4BD6F] sm:inline-flex"
            style={{
              borderColor: compareCount > 0 ? 'rgba(228,189,111,0.55)' : 'rgba(255,255,255,0.18)',
              backgroundColor: compareCount > 0 ? 'rgba(228,189,111,0.14)' : 'transparent',
              color: '#F8F5EE',
            }}
          >
            <CompareIcon className="h-3.5 w-3.5 text-[#E4BD6F]" />
            <span className="font-mono-tabular">{compareCount}/3</span>
          </button>

          {/* Vault Pill */}
          <button
            type="button"
            onClick={onOpenVault}
            data-testid="open-vault-btn"
            className="hidden cursor-pointer items-center gap-1.5 rounded-sm border px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors hover:border-[#E4BD6F] sm:inline-flex"
            style={{
              borderColor: vaultCount > 0 ? 'rgba(228,189,111,0.55)' : 'rgba(255,255,255,0.18)',
              backgroundColor: vaultCount > 0 ? 'rgba(228,189,111,0.14)' : 'transparent',
              color: '#F8F5EE',
            }}
          >
            <VaultIcon className="h-3.5 w-3.5 text-[#E4BD6F]" />
            <span className="font-mono-tabular">{vaultCount}</span>
          </button>

          {/* Engineering Dossier & Docs Pill */}
          <button
            type="button"
            onClick={onOpenDocs}
            data-testid="project-docs-launcher"
            title={isVi ? 'Mở Tài Liệu Kỹ Thuật & Kiến Trúc (4 tệp)' : 'Open Project Documentation & Architecture (4 docs)'}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors hover:border-[#E4BD6F]"
            style={{
              borderColor: 'rgba(228,189,111,0.52)',
              backgroundColor: 'rgba(228,189,111,0.14)',
              color: '#F8F5EE',
            }}
          >
            <DocumentIcon className="h-3.5 w-3.5 shrink-0 text-[#E4BD6F]" />
            <span className="font-mono-tabular hidden xl:inline">
              {isVi ? 'Tài Liệu' : 'Docs & Tech'}
            </span>
            <span className="font-mono-tabular xl:hidden">
              {isVi ? 'Docs' : 'Docs'}
            </span>
          </button>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle studio menu"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border lg:hidden"
            style={{
              borderColor: 'rgba(255,255,255,0.2)',
              color: '#F8F5EE',
            }}
          >
            {mobileOpen ? (
              <CloseIcon className="h-4 w-4" />
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h12" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Compact Menu Drawer */}
      {mobileOpen && (
        <div
          className="border-b px-4 py-3 shadow-xl lg:hidden"
          style={{
            backgroundColor: '#0B1628',
            borderColor: 'var(--masthead-border)',
            color: '#F8F5EE',
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-1 text-[10px] font-semibold"
                  style={{
                    borderColor: currency === cur ? '#E4BD6F' : 'rgba(255,255,255,0.18)',
                    backgroundColor: currency === cur ? '#E4BD6F' : 'transparent',
                    color: currency === cur ? '#0B1628' : '#CBD5E1',
                  }}
                >
                  {cur}
                </button>
              ))}
            </div>
            <span className="font-mono-tabular text-[9.5px] font-semibold text-[#E4BD6F]">
              {apiMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onJumpSection(item.id);
                }}
                className="cursor-pointer rounded-sm border px-2.5 py-2 text-left text-[10.5px] font-semibold tracking-[0.06em] text-[#F8F5EE] uppercase"
                style={{ borderColor: 'rgba(255,255,255,0.14)' }}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenCompare();
              }}
              className="cursor-pointer rounded-sm border px-2.5 py-2 text-left text-[10.5px] font-semibold text-[#E4BD6F] uppercase"
              style={{ borderColor: 'rgba(228,189,111,0.38)' }}
            >
              {isVi ? `So Sánh (${compareCount}/3)` : `Compare (${compareCount}/3)`}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenVault();
              }}
              className="cursor-pointer rounded-sm border px-2.5 py-2 text-left text-[10.5px] font-semibold text-[#E4BD6F] uppercase"
              style={{ borderColor: 'rgba(228,189,111,0.38)' }}
            >
              {isVi ? `Kho VIP (${vaultCount})` : `VIP Vault (${vaultCount})`}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
