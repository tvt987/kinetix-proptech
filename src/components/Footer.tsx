import React from 'react';
import type { Language } from '../types/proptech';
import { KinetixMark } from './Icons';

interface FooterProps {
  lang: Language;
}

export const Footer: React.FC<FooterProps> = ({ lang }) => {
  const isVi = lang === 'vi';
  return (
    <footer
      className="no-print border-t-2 py-12"
      style={{
        borderColor: 'var(--accent)',
        backgroundColor: 'var(--masthead-bg)',
        color: 'var(--masthead-ink)',
      }}
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-sm border"
                style={{
                  borderColor: 'var(--masthead-border)',
                  backgroundColor: 'rgba(250, 248, 244, 0.06)',
                  color: 'var(--hud-gold)',
                }}
              >
                <KinetixMark className="h-5 w-5" />
              </span>
              <div className="flex flex-col leading-none">
                <span className="font-display text-xl font-semibold tracking-[0.18em] text-[#FAF8F4]">
                  THE KINETIX THU THIEM
                </span>
                <span className="font-mono-tabular mt-0.5 text-[9.5px] tracking-[0.2em] text-[#E4BD6F] uppercase">
                  ARCHITECTURAL TWIN · PROPTECH v6.0
                </span>
              </div>
            </div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#CBD5E1]">
              {isVi
                ? 'Ấn phẩm kiến trúc số 3D & bàn thẩm định tài chính bất động sản hạng sang tại Bán đảo Thủ Thiêm. Đồng nhất toán học tuyệt đối giữa TypeScript và .NET 10.'
                : 'Golden-Hour 3D architectural digital twin and institutional underwriting workbench for The Kinetix Thu Thiem. Cross-language verified across TypeScript & .NET 10.'}
            </p>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-mono-tabular border-b border-white/15 pb-2 text-[10px] font-semibold tracking-[0.18em] text-[#E4BD6F] uppercase">
              {isVi ? 'Kiến Trúc' : 'Architecture'}
            </h4>
            <ul className="font-mono-tabular mt-3 space-y-1.5 text-[11px] text-[#CBD5E1]">
              <li>28 Stories · 114m</li>
              <li>36 Residences (F04–F28)</li>
              <li>44dB Triple Low-E</li>
              <li>Ray-vs-AABB Sightlines</li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-mono-tabular border-b border-white/15 pb-2 text-[10px] font-semibold tracking-[0.18em] text-[#E4BD6F] uppercase">
              {isVi ? 'Tài Chính VN' : 'VN FinTech'}
            </h4>
            <ul className="font-mono-tabular mt-3 space-y-1.5 text-[11px] text-[#CBD5E1]">
              <li>5-Bank Two-Phase PMT</li>
              <li>TT219 VAT & NĐ10 Cap</li>
              <li>Newton-Raphson IRR</li>
              <li>72h Escrow HTTP 409</li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-mono-tabular border-b border-white/15 pb-2 text-[10px] font-semibold tracking-[0.18em] text-[#E4BD6F] uppercase">
              {isVi ? 'Phòng Khách Riêng' : 'Private Advisory'}
            </h4>
            <ul className="mt-3 space-y-1.5 text-[11px] text-[#CBD5E1]">
              <li>Kinetix Riverfront Gallery, Thu Thiem</li>
              <li className="font-mono-tabular">Hotline: +84 931 467 024</li>
              <li className="font-mono-tabular">tinhkun102@gmail.com</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-2 border-t border-white/15 pt-5 text-[11px] text-[#94A3B8] sm:flex-row sm:items-center">
          <p>
            {isVi
              ? 'Dữ liệu mô phỏng tài chính, ánh sáng mặt trời và tầm nhìn phục vụ thẩm định đầu tư minh bạch.'
              : 'All financial, solar, microclimate, and sightline projections are deterministic architectural & institutional models.'}
          </p>
          <span className="font-mono-tabular shrink-0 font-semibold text-[#E4BD6F]">
            TVT STUDIO · .NET 10 + REACT 19 + WEBGL2
          </span>
        </div>
      </div>
    </footer>
  );
};
