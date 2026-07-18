/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Shield, BookOpen, Key, Eye, EyeOff, CheckCircle } from 'lucide-react';
import { User } from '../types';
import DigitalBackground from './DigitalBackground';
import LocalModeBanner from './LocalModeBanner';
// @ts-ignore
import schoolLogo from '../assets/images/school_logo_1784186646291.jpg';

interface LoginProps {
  onLoginSuccess: (user: User) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Quick fill helper
  const handleQuickFill = (role: 'admin' | 'guru') => {
    if (role === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('guru');
      setPassword('guru123');
    }
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Username dan Password wajib diisi!');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Autentikasi gagal');
      }

      if (data.success && data.user) {
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setError(err.message || 'Koneksi ke server gagal. Pastikan server aktif.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col justify-start font-sans overflow-hidden">
      {/* Active, Elegant Digitalization Backgound */}
      <DigitalBackground />

      <LocalModeBanner />

      <div className="flex-1 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative z-10">

      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="flex justify-center">
          <div className="bg-white p-2 rounded-2xl shadow-xl shadow-emerald-500/10 flex items-center justify-center border border-white/40 w-24 h-24">
            <img 
              src={schoolLogo} 
              alt="Logo Resmi SDN Menteng Atas 05" 
              className="w-20 h-20 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold font-display text-white tracking-wider">
          PRESENSI
        </h2>
         <h2 className="mt-6 text-center text-3xl font-extrabold font-display text-white tracking-wider">
          SDN MENTENG ATAS 05
        </h2>
        <p className="mt-2 text-center text-sm text-emerald-300/90 font-medium">
          Sistem Kehadiran Siswa Profesional Berbasis Web
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10 px-4 sm:px-0">
        <div className="bg-white/95 backdrop-blur-md py-8 px-4 shadow-2xl border border-white/20 rounded-3xl sm:px-10">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl">
                <p className="text-sm font-semibold text-rose-700">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="username" className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Username
              </label>
              <div className="mt-1.5 relative rounded-md shadow-sm">
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full px-4 py-3 border border-slate-200 rounded-xl placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-slate-900 font-medium text-sm transition-all duration-150"
                  placeholder="Masukkan username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Password
              </label>
              <div className="mt-1.5 relative rounded-md shadow-sm">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full px-4 py-3 pr-12 border border-slate-200 rounded-xl placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-slate-900 font-medium text-sm transition-all duration-150"
                  placeholder="Masukkan password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-lg shadow-emerald-600/10 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-all duration-150 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Memverifikasi...
                  </span>
                ) : (
                  'Masuk ke Sistem'
                )}
              </button>
            </div>
          </form>

         {/* Quick Demo Logins Helper */}
          <div className="mt-8 border-t border-slate-100 pt-6">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center mb-4">
              Akses Cepat Demo Pengguna
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleQuickFill('guru')}
                className="flex flex-col items-center justify-center p-3 border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 rounded-2xl transition-all duration-150 group cursor-pointer"
              >
                <div className="bg-emerald-100 group-hover:bg-emerald-200 text-emerald-800 p-1.5 rounded-xl mb-1.5 transition-colors">
                  <BookOpen className="h-4 w-4" />
                </div>
                <span className="text-xs font-extrabold text-slate-700">Role: GURU</span>
                <span className="text-[10px] text-slate-400 font-semibold"></span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFill('admin')}
                className="flex flex-col items-center justify-center p-3 border border-slate-200 hover:border-violet-500 hover:bg-violet-50/40 rounded-2xl transition-all duration-150 group cursor-pointer"
              >
                <div className="bg-violet-100 group-hover:bg-violet-200 text-violet-800 p-1.5 rounded-xl mb-1.5 transition-colors">
                  <Shield className="h-4 w-4" />
                </div>
                <span className="text-xs font-extrabold text-slate-700">Role: ADMIN</span>
                <span className="text-[10px] text-slate-400 font-semibold"></span>
              </button>
            </div>
            <p className="mt-4 text-[9px] text-center text-slate-400 font-bold flex items-center justify-center gap-1 uppercase tracking-wide">
              <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
              Keamanan Relasional Terenkripsi Aktif
            </p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
