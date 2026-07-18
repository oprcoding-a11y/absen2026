/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Info, ChevronDown, ChevronUp, Database, RefreshCw, Check, Download, AlertTriangle } from 'lucide-react';

export default function LocalModeBanner() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // If local mode is not active, render nothing
  if (!window.__useLocalMode) {
    return null;
  }

  const handleReconnect = () => {
    setIsResetting(true);
    setTimeout(() => {
      window.__toggleLocalMode(false);
    }, 1000);
  };

  const handleDownloadSQL = async () => {
    setIsDownloading(true);
    try {
      const response = await fetch('/api/db/schema');
      if (response.ok) {
        const sqlText = await response.text();
        const blob = new Blob([sqlText], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'backup_kehadiran_aktif.sql';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error('Gagal mengunduh skema SQL', e);
      alert('Gagal mengunduh skema SQL dari memori lokal.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="bg-amber-50 border-b border-amber-200 py-3.5 px-4 sm:px-6 lg:px-8 no-print z-50">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          
          {/* Main Info */}
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-lg text-amber-800 shrink-0 mt-0.5">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-amber-900 tracking-wide uppercase">
                Mode Lokal Mandiri Aktif (Client-Only)
              </p>
              <p className="text-xs text-amber-800 mt-0.5 font-medium leading-relaxed">
                Aplikasi berjalan 100% lancar di browser Anda. Semua data murid, rombel, dan absensi tersimpan dengan aman secara lokal di memori browser ini karena server Node.js backend belum diaktifkan/tidak terjangkau di hosting Anda.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-end md:self-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100/80 rounded-lg border border-amber-200 transition-all cursor-pointer"
            >
              {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              Lihat Solusi Hosting
            </button>
            
            <button
              onClick={handleDownloadSQL}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {isDownloading ? 'Mengekspor...' : 'Unduh Backup SQL'}
            </button>

            <button
              onClick={handleReconnect}
              disabled={isResetting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isResetting ? 'animate-spin' : ''}`} />
              Hubungkan Server
            </button>
          </div>

        </div>

        {/* Expanded Solutions Panel */}
        {isOpen && (
          <div className="mt-4 pt-4 border-t border-amber-200/80 text-xs text-slate-700 animate-fadeIn leading-relaxed">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Left Column: Why this happened */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-amber-950 flex items-center gap-1.5 text-[13px]">
                  <Database className="h-4 w-4 text-amber-700" />
                  Mengapa Hal ini Terjadi?
                </h4>
                <p>
                  Aplikasi Presensi ini didesain sebagai aplikasi <strong>Full-Stack (React Frontend + Node.js Express Backend + Database)</strong>. 
                </p>
                <p>
                  Ketika Anda mengunggahnya ke hosting biasa (cPanel) sebagai file statis HTML/CSS/JS (folder <code className="bg-amber-100 px-1 py-0.5 rounded text-amber-900 font-mono text-[10px]">dist</code> saja), browser tidak dapat menghubungi file backend server Node.js sehingga memicu blank putih atau error JSON.
                </p>
                <div className="bg-amber-100/40 p-3 rounded-xl border border-amber-200">
                  <p className="font-bold text-amber-950 mb-1">💡 Solusi Cepat Kami:</p>
                  Sistem kami secara otomatis mendeteksi masalah ini dan langsung beralih ke <strong>Mode Lokal Mandiri (Offline-First)</strong>. Anda tetap dapat menginput absensi kelas, mencetak PDF, merekap, dan mengelola data siswa dengan normal. Data Anda tersimpan di browser Anda!
                </div>
              </div>

              {/* Right Column: Step-by-Step cPanel Configuration */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-amber-950 flex items-center gap-1.5 text-[13px]">
                  <Info className="h-4 w-4 text-amber-700" />
                  Cara Setting Server Node.js di cPanel Anda
                </h4>
                <p>Jika Anda ingin menghubungkannya ke database server MySQL hosting agar data tersimpan di hosting:</p>
                <ol className="list-decimal pl-4 space-y-2 text-[11px]">
                  <li>
                    Masuk ke <strong>cPanel</strong> hosting Anda, cari menu <strong>"Setup Node.js App"</strong>.
                  </li>
                  <li>
                    Klik <strong>"Create Application"</strong>, pilih versi Node.js (misalnya v18 ke atas).
                  </li>
                  <li>
                    Set <strong>Application root</strong> ke folder aplikasi Anda (misal: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">presensi</code>).
                  </li>
                  <li>
                    Set <strong>Application URL</strong> ke subfolder yang diinginkan (misal: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">presensi</code>).
                  </li>
                  <li>
                    Set <strong>Application startup file</strong> ke <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">dist/server.cjs</code> (hasil compile backend server Anda).
                  </li>
                  <li>
                    Buat database MySQL di menu cPanel <strong>"MySQL Database Wizard"</strong>. Unduh backup SQL di atas dengan mengklik tombol kuning dan import file SQL tersebut di <strong>phpMyAdmin</strong> Anda.
                  </li>
                  <li>
                    Klik <strong>"Run NPM Install"</strong> di cPanel Node.js App dan restart aplikasinya.
                  </li>
                </ol>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}
