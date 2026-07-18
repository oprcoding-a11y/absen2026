/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LogOut, User as UserIcon, BookOpen, Shield, Menu } from 'lucide-react';
import { User, SchoolSettings } from '../types';
// @ts-ignore
import schoolLogo from '../assets/images/school_logo_1784186646291.jpg';

interface NavbarProps {
  user: User;
  settings: SchoolSettings;
  onLogout: () => void;
}

export default function Navbar({ user, settings, onLogout }: NavbarProps) {
  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-40 no-print font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Left Side: Brand and School */}
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 bg-white p-1 rounded-xl shadow-sm flex items-center justify-center border border-slate-150 w-9 h-9">
              <img 
                src={schoolLogo} 
                alt="Logo Resmi SDN Menteng Atas 05" 
                className="w-7 h-7 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <span className="block text-sm font-extrabold text-slate-900 tracking-tight leading-none uppercase">
                PRESENSI SDN MENTENG ATAS 05
              </span>
              <span className="block text-[11px] text-slate-500 font-medium mt-1">
                {settings.namaSekolah || 'Sekolah'}
              </span>
            </div>
          </div>

          {/* Right Side: Profile and Actions */}
          <div className="flex items-center gap-4">
            {/* User Profile Badge (Desktop) */}
            <div className="flex items-center gap-3 bg-slate-50 border border-slate-150 py-1.5 pl-3 pr-3 rounded-full">
              {/* Role icon */}
              <div className={`p-1.5 rounded-full ${
                user.role === 'admin' 
                  ? 'bg-violet-100 text-violet-700' 
                  : 'bg-emerald-100 text-emerald-700'
              }`}>
                {user.role === 'admin' ? <Shield className="h-4 w-4" /> : <UserIcon className="h-4 w-4" />}
              </div>
              <div className="text-left hidden sm:block">
                <p className="text-xs font-bold text-slate-800 leading-tight">
                  {user.name}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className={`inline-block px-1.5 py-0.2 text-[9px] font-extrabold tracking-wider rounded uppercase ${
                    user.role === 'admin'
                      ? 'bg-violet-100 text-violet-800 border border-violet-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}>
                    {user.role === 'admin' ? 'Administrator' : 'Guru Kelas'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    TA: {settings.tahunAjaran}
                  </span>
                </div>
              </div>
            </div>

            {/* Logout Button */}
            <button
              onClick={onLogout}
              className="flex items-center justify-center gap-2 px-3 py-2 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-600 rounded-xl hover:bg-rose-50/50 transition-all duration-150 text-sm font-semibold"
              title="Keluar dari Sistem"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
