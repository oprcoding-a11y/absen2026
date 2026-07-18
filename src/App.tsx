/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Settings, 
  FileText, 
  Shield, 
  User as UserIcon,
  BookOpen, 
  Info,
  Calendar,
  Lock,
  Compass
} from 'lucide-react';
import { User, Class, Student, SchoolSettings } from './types';
import { safeStorage } from './lib/safeStorage';
import Login from './components/Login';
import Navbar from './components/Navbar';
import TeacherDashboard from './components/TeacherDashboard';
import RecapDashboard from './components/RecapDashboard';
import AdminDashboard from './components/AdminDashboard';
import LocalModeBanner from './components/LocalModeBanner';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>({
    kepalaSekolah: 'Drs. H. Mulyono, M.Pd',
    nipKepalaSekolah: '19750812 200003 1 002',
    namaGuru: 'Siti Aminah, S.Pd',
    namaAdmin: 'Budi Santoso, S.Kom',
    namaSekolah: 'SD Negeri Menteng Atas 05',
    alamatSekolah: 'Jl. Merdeka No. 45, Jakarta Pusat, DKI Jakarta',
    tahunAjaran: '2026/2027',
    semester: 'Ganjil'
  });
  
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'input' | 'rekap' | 'profil'>('input');
  const [adminActiveTab, setAdminActiveTab] = useState<'control' | 'rekap'>('control');

  // Hydrate session and fetch initial data
  useEffect(() => {
    const savedUser = safeStorage.getItem('presensi_user');
    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch (e) {
        safeStorage.removeItem('presensi_user');
      }
    }
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch settings
      try {
        const resSettings = await fetch('/api/settings');
        if (resSettings.ok) {
          const dataSettings = await resSettings.json();
          if (dataSettings && typeof dataSettings === 'object') {
            setSettings(dataSettings);
          }
        }
      } catch (err) {
        console.warn('Gagal memuat pengaturan sekolah dari server:', err);
      }

      // 2. Fetch classes
      try {
        const resClasses = await fetch('/api/classes');
        if (resClasses.ok) {
          const dataClasses = await resClasses.json();
          if (Array.isArray(dataClasses)) {
            setClasses(dataClasses);
          }
        }
      } catch (err) {
        console.warn('Gagal memuat kelas dari server:', err);
      }

      // 3. Fetch students
      try {
        const resStudents = await fetch('/api/students');
        if (resStudents.ok) {
          const dataStudents = await resStudents.json();
          if (Array.isArray(dataStudents)) {
            setStudents(dataStudents);
          }
        }
      } catch (err) {
        console.warn('Gagal memuat siswa dari server:', err);
      }
    } catch (e) {
      console.error('Gagal mengambil data awal dari server.', e);
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    safeStorage.setItem('presensi_user', JSON.stringify(user));
    // Reset defaults
    setActiveTab('input');
    setAdminActiveTab('control');
    fetchData();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    safeStorage.removeItem('presensi_user');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-10 w-10 text-emerald-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs font-extrabold text-slate-800 tracking-wider uppercase mt-2">Memuat Sistem Presensi...</span>
          <span className="text-[10px] text-slate-400 font-semibold">Menginisialisasi konfigurasi relasional aman</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans transition-colors duration-150">
      
      {/* Local Mode Banner */}
      <LocalModeBanner />

      {/* 1. Universal Top Navigation */}
      <Navbar user={currentUser} settings={settings} onLogout={handleLogout} />

      {/* 2. Sub-Header Tab Selectors (Role Based) */}
      <div className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            
            {/* GURU TABS */}
            {currentUser.role === 'guru' && (
              <>
                <button
                  onClick={() => setActiveTab('input')}
                  className={`py-4 px-1 border-b-2 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    activeTab === 'input'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  Menginput Kehadiran
                </button>
                <button
                  onClick={() => setActiveTab('rekap')}
                  className={`py-4 px-1 border-b-2 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    activeTab === 'rekap'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  Rekapitulasi & Laporan Bulanan
                </button>
              </>
            )}

            {/* ADMIN TABS */}
            {currentUser.role === 'admin' && (
              <>
                <button
                  onClick={() => setAdminActiveTab('control')}
                  className={`py-4 px-1 border-b-2 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    adminActiveTab === 'control'
                      ? 'border-slate-900 text-slate-900 font-extrabold'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Shield className="h-4 w-4 text-violet-600" />
                  Panel Administrasi Utama
                </button>
                <button
                  onClick={() => setAdminActiveTab('rekap')}
                  className={`py-4 px-1 border-b-2 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    adminActiveTab === 'rekap'
                      ? 'border-slate-900 text-slate-900 font-extrabold'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <FileText className="h-4 w-4 text-indigo-600" />
                  Laporan Rekap Bulanan
                </button>
              </>
            )}

          </div>
        </div>
      </div>

      {/* 3. Main Dashboard Routing Views */}
      <main className="flex-1">
        
        {/* ================= GURU ACCESS ROUTER ================= */}
        {currentUser.role === 'guru' && (
          <div className="animate-fade-in">
            {activeTab === 'input' && (
              <TeacherDashboard 
                user={currentUser} 
                classes={classes} 
                students={students} 
                onAttendanceSaved={fetchData} 
              />
            )}
            
            {activeTab === 'rekap' && (
              <RecapDashboard 
                classes={classes} 
                students={students} 
                settings={settings} 
                user={currentUser}
              />
            )}
          </div>
        )}

        {/* ================= ADMIN ACCESS ROUTER ================= */}
        {currentUser.role === 'admin' && (
          <div className="animate-fade-in">
            {adminActiveTab === 'control' && (
              <AdminDashboard 
                user={currentUser}
                classes={classes}
                students={students}
                settings={settings}
                onDataChanged={fetchData}
              />
            )}

            {adminActiveTab === 'rekap' && (
              <RecapDashboard 
                classes={classes} 
                students={students} 
                settings={settings} 
                user={currentUser}
              />
            )}
          </div>
        )}

      </main>

      {/* 4. Humble School Copyright Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-[10px] text-slate-400 font-semibold no-print uppercase tracking-wider">
        <span>&copy; 2026 {settings.namaSekolah} &bull; Dikembangkan Profesional oleh {settings.namaAdmin}</span>
      </footer>

    </div>
  );
}
