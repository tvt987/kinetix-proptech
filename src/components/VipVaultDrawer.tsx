import React, { useEffect, useMemo, useState } from 'react';
import type {
  ActiveEscrowHold,
  CurrencyCode,
  ResidenceUnit36,
} from '../types/studioContract';
import type { Language, VipPassRecord } from '../types/proptech';
import { formatCurrency } from '../engines/currencyEngine';
import { loadVipPasses } from '../engines/vaultStorageEngine';
import { CloseIcon, ShieldCheckIcon, TrashIcon, VaultIcon } from './Icons';

export interface VipVaultDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  residences: readonly ResidenceUnit36[];
  shortlistIds: readonly string[];
  reservedUnitIds: Record<string, ActiveEscrowHold>;
  vipPasses?: readonly VipPassRecord[];
  currency: CurrencyCode;
  lang: Language;
  onRemoveShortlist: (unitId: string) => void;
  onReleaseEscrowHold: (unitId: string) => void;
  onInspectUnit: (unitId: string) => void;
  onOpenEscrow: (unitId: string) => void;
}

function formatHms(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const VipVaultDrawer: React.FC<VipVaultDrawerProps> = ({
  isOpen,
  onClose,
  residences,
  shortlistIds,
  reservedUnitIds,
  vipPasses: providedVipPasses,
  currency,
  lang,
  onRemoveShortlist,
  onReleaseEscrowHold,
  onInspectUnit,
  onOpenEscrow,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'shortlist' | 'holds' | 'passes'>('shortlist');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const vipPasses = useMemo(() => providedVipPasses ?? loadVipPasses(), [providedVipPasses]);

  const activeHoldEntries = Object.entries(reservedUnitIds);

  useEffect(() => {
    if (!isOpen || activeHoldEntries.length === 0) return undefined;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [isOpen, activeHoldEntries.length]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortlistedUnits = shortlistIds
    .map((id) => residences.find((u) => u.id === id))
    .filter((u): u is ResidenceUnit36 => Boolean(u));

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'var(--backdrop-veil)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Kho lưu trữ VIP cá nhân' : 'Private Client Vault'}
      data-testid="vip-vault-drawer"
    >
      <div
        className="flex h-full w-full max-w-lg flex-col overflow-hidden border-l shadow-2xl"
        style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-strong)' }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ backgroundColor: 'var(--masthead-bg)', borderColor: 'var(--masthead-border)', color: 'var(--masthead-ink)' }}
        >
          <div className="flex items-center gap-2.5">
            <VaultIcon className="h-4 w-4 text-[#E4BD6F]" />
            <div>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.16em] text-[#E4BD6F] uppercase">
                {isVi ? 'KHO LƯU TRỮ KHÁCH HÀNG VIP' : 'PRIVATE CLIENT VAULT'}
              </div>
              <div className="text-xs text-[#CBD5E1]">
                {isVi ? 'Lưu bền vững trên thiết bị · Đồng bộ 3D' : 'Persistent Local Vault · 3D Twin Synced'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[#FAF8F4]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
          {[
            { id: 'shortlist' as const, label: isVi ? `Quan Tâm (${shortlistedUnits.length})` : `Shortlist (${shortlistedUnits.length})` },
            { id: 'holds' as const, label: isVi ? `Khóa 72h (${activeHoldEntries.length})` : `72h Holds (${activeHoldEntries.length})` },
            { id: 'passes' as const, label: isVi ? `Thẻ VIP (${vipPasses.length})` : `Passes (${vipPasses.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="font-mono-tabular cursor-pointer border-b-2 py-2.5 text-[10px] font-bold uppercase"
              style={{
                borderColor: tab === item.id ? 'var(--accent)' : 'transparent',
                color: tab === item.id ? 'var(--text-heading)' : 'var(--text-muted)',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'shortlist' && (
            <div className="space-y-3">
              {shortlistedUnits.length === 0 ? (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Chưa lưu căn hộ nào.' : 'No shortlisted residences saved yet.'}
                </p>
              ) : (
                shortlistedUnits.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-sm border p-3.5"
                    style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--accent)' }}>
                          {u.code} · F{u.floor}
                        </span>
                        <h4 className="font-display text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
                          {isVi ? u.nameVi : u.nameEn}
                        </h4>
                        <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                          {formatCurrency(u.priceVnd, currency, lang, { compact: true })} · {u.areaSqm.toFixed(1)} m²
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveShortlist(u.id)}
                        aria-label={`Remove ${u.code}`}
                        className="cursor-pointer p-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onInspectUnit(u.id);
                          onClose();
                        }}
                        className="flex-1 cursor-pointer rounded-sm border py-1.5 text-[10px] font-bold uppercase"
                        style={{ borderColor: 'var(--border-navy)', color: 'var(--text-heading)' }}
                      >
                        {isVi ? 'Xem 3D' : 'Focus 3D'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenEscrow(u.id);
                        }}
                        className="flex-1 cursor-pointer rounded-sm py-1.5 text-[10px] font-bold uppercase"
                        style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                      >
                        {isVi ? 'Khóa Cọc 72h' : 'Lock 72h'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'holds' && (
            <div className="space-y-3">
              {activeHoldEntries.length === 0 ? (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Chưa có giao dịch khóa cọc 72h nào đang hoạt động.' : 'No active 72:00:00 escrow locks yet.'}
                </p>
              ) : (
                activeHoldEntries.map(([unitId, hold]) => {
                  const u = residences.find((r) => r.id === unitId);
                  return (
                    <div
                      key={unitId}
                      className="rounded-sm border p-3.5"
                      style={{
                        backgroundColor: 'var(--status-reserved-bg)',
                        borderColor: 'var(--status-reserved-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--status-reserved)' }}>
                          <ShieldCheckIcon className="h-3.5 w-3.5" />
                          {u?.code ?? unitId} · {hold.holdId}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                          {formatHms(hold.expiresAtMs - nowMs)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {isVi ? 'Khách hàng' : 'Client'}: {hold.clientMask}
                      </div>
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onInspectUnit(unitId);
                            onClose();
                          }}
                          className="flex-1 cursor-pointer rounded-sm border py-1 text-[10px] font-bold uppercase"
                          style={{ borderColor: 'var(--border-navy)', color: 'var(--text-heading)' }}
                        >
                          {isVi ? 'Xem Trên Tháp 3D' : 'View on 3D Tower'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onReleaseEscrowHold(unitId)}
                          className="cursor-pointer rounded-sm border px-2.5 py-1 text-[10px] font-bold uppercase"
                          style={{ borderColor: 'var(--status-sold-border)', color: 'var(--status-sold)' }}
                        >
                          {isVi ? 'Hủy Khóa' : 'Release'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'passes' && (
            <div className="space-y-3">
              {vipPasses.length === 0 ? (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Chưa phát hành thẻ mời xem nhà riêng.' : 'No private viewing VIP passes issued yet.'}
                </p>
              ) : (
                vipPasses.map((p) => (
                  <div
                    key={p.passCode}
                    className="rounded-sm border p-3.5"
                    style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--accent)' }}>
                      {p.passCode} · {p.residenceCode}
                    </div>
                    <div className="mt-1 text-xs font-semibold" style={{ color: 'var(--text-heading)' }}>
                      {p.clientName} · {p.dateIso} ({p.timeSlot})
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
