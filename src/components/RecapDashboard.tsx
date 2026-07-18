/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  FileText, 
  Calendar, 
  Users, 
  ArrowDown, 
  Sparkles,
  Search,
  CheckCircle,
  TrendingUp,
  Printer
} from 'lucide-react';
import { Class, Student, Attendance, SchoolSettings, User } from '../types';
// @ts-ignore
import schoolLogo from '../assets/images/school_logo_1784186646291.jpg';

interface RecapDashboardProps {
  classes: Class[];
  students: Student[];
  settings: SchoolSettings;
  user?: User; // Optional: logged in user context for class filtering
}

interface StudentStats {
  id: string;
  nis: string;
  name: string;
  gender: 'L' | 'P';
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  totalDays: number;
  percentage: number;
}

export default function RecapDashboard({ classes, students, settings, user }: RecapDashboardProps) {
  // Filter classes available for the logged-in user
  const availableClasses = user && user.role === 'guru' && user.classId
    ? classes.filter(c => c.id === user.classId)
    : classes;

  const [selectedClassId, setSelectedClassId] = useState('');
  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2026-07-15'); // Current date context
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'preview'>('table');
  
  const [attendanceData, setAttendanceData] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Set default class
  useEffect(() => {
    if (availableClasses.length > 0 && (!selectedClassId || !availableClasses.some(c => c.id === selectedClassId))) {
      setSelectedClassId(availableClasses[0].id);
    }
  }, [availableClasses, selectedClassId]);

  // Fetch all attendance for calculation
  useEffect(() => {
    if (!selectedClassId) return;

    const fetchAttendance = async () => {
      setLoading(true);
      setError(null);
      try {
        // Fetch full attendance for class within the selected dates
        const response = await fetch(`/api/attendance?classId=${selectedClassId}`);
        if (!response.ok) throw new Error('Gagal memuat rekap kehadiran');
        const data: Attendance[] = await response.json();
        
        // Filter by date range in memory
        const filtered = data.filter(a => a.date >= startDate && a.date <= endDate);
        setAttendanceData(filtered);
      } catch (err: any) {
        setError(err.message || 'Error memuat data rekap');
      } finally {
        setLoading(false);
      }
    };

    fetchAttendance();
  }, [selectedClassId, startDate, endDate]);

  // Calculate stats for each student in the class
  const classStudents = students.filter(s => s.classId === selectedClassId);
  
  const statsList: StudentStats[] = classStudents.map(student => {
    const records = attendanceData.filter(a => a.studentId === student.id);
    const hadir = records.filter(r => r.status === 'H').length;
    const sakit = records.filter(r => r.status === 'S').length;
    const izin = records.filter(r => r.status === 'I').length;
    const alpa = records.filter(r => r.status === 'A').length;
    const totalDays = records.length;
    
    // Percentage: Present / Total logged days
    // If no records, default to 100% or 0% depending on interpretation. We'll show 100% default for empty.
    const percentage = totalDays > 0 ? Math.round((hadir / totalDays) * 100) : 100;

    return {
      id: student.id,
      nis: student.nis,
      name: student.name,
      gender: student.gender,
      hadir,
      sakit,
      izin,
      alpa,
      totalDays,
      percentage
    };
  });

  // Filter stats list by search term
  const filteredStats = statsList.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.nis.includes(searchTerm)
  );

  // Overall statistics
  const getOverallStats = () => {
    if (statsList.length === 0) return { avgPercentage: 100, totalHadir: 0, totalSakit: 0, totalIzin: 0, totalAlpa: 0 };
    
    const sumPercentage = statsList.reduce((acc, curr) => acc + curr.percentage, 0);
    const avgPercentage = Math.round(sumPercentage / statsList.length);
    
    const totalHadir = statsList.reduce((acc, curr) => acc + curr.hadir, 0);
    const totalSakit = statsList.reduce((acc, curr) => acc + curr.sakit, 0);
    const totalIzin = statsList.reduce((acc, curr) => acc + curr.izin, 0);
    const totalAlpa = statsList.reduce((acc, curr) => acc + curr.alpa, 0);

    return { avgPercentage, totalHadir, totalSakit, totalIzin, totalAlpa };
  };

  const overall = getOverallStats();
  const selectedClassName = classes.find(c => c.id === selectedClassId)?.name || 'Kelas';

  // Export CSV (Excel compatible)
  const handleExportExcel = () => {
    if (statsList.length === 0) return;

    // Header in Indonesian
    const headers = [
      'No',
      'NIS',
      'Nama Siswa',
      'Jenis Kelamin',
      'Hadir (H)',
      'Sakit (S)',
      'Izin (I)',
      'Alpa (A)',
      'Total Hari Pendataan',
      'Persentase Kehadiran (%)'
    ];

    const rows = statsList.map((s, idx) => [
      idx + 1,
      s.nis,
      s.name,
      s.gender,
      s.hadir,
      s.sakit,
      s.izin,
      s.alpa,
      s.totalDays,
      `${s.percentage}%`
    ]);

    // Format CSV
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Rekap_Kehadiran_${selectedClassName}_${startDate}_s.d_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export PDF via window.print()
  const handlePrintPDF = () => {
    window.print();
  };

  const formatDateIndo = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const day = parseInt(parts[2]);
    const monthIndex = parseInt(parts[1]) - 1;
    const year = parts[0];
    return `${day} ${months[monthIndex]} ${year}`;
  };

  const renderFormalReport = (isOnScreen: boolean = false) => {
    return (
      <div className={`font-sans bg-white text-slate-900 text-xs leading-relaxed ${
        isOnScreen 
          ? 'p-8 sm:p-12 border border-slate-200 shadow-xl rounded-2xl max-w-4xl mx-auto' 
          : 'p-8'
      }`}>
        {/* Kop Surat / Elegant Official School Letterhead */}
        <div className="border-b-2 border-slate-900 pb-5 mb-6 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left relative">
          <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-200 shadow-sm shrink-0">
            <img 
              src={schoolLogo} 
              alt="Logo Sekolah" 
              className="w-16 h-16 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-wide uppercase leading-tight">
              {settings.namaSekolah || 'SD NEGERI MENTENG ATAS 05'}
            </h2>
            <p className="text-xs font-bold text-indigo-600 tracking-wider uppercase mt-1">
              Dinas Pendidikan dan Kebudayaan Republik Indonesia
            </p>
            <p className="text-[11px] text-slate-500 mt-1.5 font-medium">
              {settings.alamatSekolah || 'Jl. Merdeka No. 45, Jakarta Pusat'} &bull; Telp: (021) 1234567 &bull; Email: sdnmentengatas05@sch.id
            </p>
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-8 bg-slate-50 py-4 px-6 rounded-xl border border-slate-200/60">
          <h3 className="text-xs sm:text-sm font-extrabold tracking-wider uppercase text-slate-800">
            LAPORAN REKAPITULASI KEHADIRAN SISWA BULANAN
          </h3>
          <p className="text-slate-500 text-xs mt-1.5 font-medium">
            Periode Penilaian: <strong className="text-slate-800">{formatDateIndo(startDate)}</strong> s.d <strong className="text-slate-800">{formatDateIndo(endDate)}</strong>
          </p>
        </div>

        {/* School Meta info / Dashboard-like Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 font-semibold text-[11px] text-slate-700">
          <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-150 space-y-2">
            <div className="flex justify-between pb-1.5 border-b border-slate-100">
              <span className="text-slate-400">Nama Sekolah</span>
              <span className="text-slate-800 font-bold">{settings.namaSekolah}</span>
            </div>
            <div className="flex justify-between pb-1.5 border-b border-slate-100">
              <span className="text-slate-400">Kelas / Rombel</span>
              <span className="text-slate-800 font-bold">{selectedClassName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Tahun Ajaran</span>
              <span className="text-slate-800 font-bold">{settings.tahunAjaran} ({settings.semester})</span>
            </div>
          </div>
          
          <div className="bg-emerald-50/30 p-4 rounded-xl border border-emerald-100 space-y-2">
            <div className="flex justify-between pb-1.5 border-b border-emerald-100/50">
              <span className="text-emerald-800/70">Rata-rata Kehadiran</span>
              <span className="text-emerald-700 font-extrabold">{overall.avgPercentage}%</span>
            </div>
            <div className="flex justify-between pb-1.5 border-b border-emerald-100/50">
              <span className="text-emerald-800/70">Total Siswa Terdaftar</span>
              <span className="text-slate-800 font-bold">{classStudents.length} Siswa</span>
            </div>
            <div className="flex justify-between">
              <span className="text-emerald-800/70">Dicetak Pada Tanggal</span>
              <span className="text-slate-800 font-bold">{formatDateIndo('2026-07-15')}</span>
            </div>
          </div>
        </div>

        {/* Core Table */}
        <div className="overflow-x-auto w-full">
          <table className="w-full border-collapse border border-slate-300 text-[10px] mb-8 min-w-[600px] shadow-xs rounded-xl overflow-hidden">
            <thead>
              <tr className="bg-slate-900 text-white print:bg-slate-900 print:text-white">
                <th className="border border-slate-300 px-2 py-2 text-center w-8">No</th>
                <th className="border border-slate-300 px-3 py-2 text-center w-20">NIS</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Nama Lengkap Siswa</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-10">JK</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-10 bg-emerald-950 text-emerald-300">H</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-10 bg-blue-950 text-blue-300">S</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-10 bg-amber-950 text-amber-300">I</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-10 bg-rose-950 text-rose-300">A</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-16">Total Hari</th>
                <th className="border border-slate-300 px-3 py-2 text-right w-20">Persentase</th>
              </tr>
            </thead>
            <tbody>
              {statsList.map((s, idx) => {
                const serialNumber = idx + 1;
                const isEven = serialNumber % 2 === 0;
                // Even rows get soft light green background, Odd rows remain white
                const rowClass = isEven 
                  ? 'bg-emerald-50/75 print:bg-[#eefbf4]' 
                  : 'bg-white print:bg-white';

                return (
                  <tr 
                    key={s.id} 
                    className={`${rowClass} hover:bg-emerald-50/30 transition-colors duration-150`}
                  >
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-slate-500">{serialNumber}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center font-mono font-bold text-slate-700">{s.nis}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-left font-bold text-slate-800">{s.name}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center text-slate-600 font-semibold">{s.gender}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-emerald-700 bg-emerald-50/30 print:bg-emerald-50/10">{s.hadir}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-blue-700 bg-blue-50/30 print:bg-blue-50/10">{s.sakit}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-amber-700 bg-amber-50/30 print:bg-amber-50/10">{s.izin}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-rose-700 bg-rose-50/30 print:bg-rose-50/10">{s.alpa}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center text-slate-600 font-semibold">{s.totalDays}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right font-extrabold text-slate-900">{s.percentage}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Validation Block: Elegant Signatures */}
        <div className="flex flex-col sm:flex-row justify-between items-start mt-12 text-[11px] px-8 font-semibold gap-6">
          <div className="text-center sm:text-left min-w-[200px]">
            <p className="text-slate-400">Mengetahui,</p>
            <p className="font-bold uppercase text-slate-800 mt-1">Kepala Sekolah</p>
            <div className="h-16"></div>
            <p className="underline font-bold text-slate-900">{settings.kepalaSekolah || 'Drs. H. Mulyono, M.Pd'}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">NIP. {settings.nipKepalaSekolah || '-'}</p>
          </div>
          <div className="text-center sm:text-right min-w-[200px]">
            <p className="text-slate-400">Jakarta, {formatDateIndo('2026-07-15')}</p>
            <p className="font-bold uppercase text-slate-800 mt-1">Guru Kelas</p>
            <div className="h-16"></div>
            <p className="underline font-bold text-slate-900">{settings.namaGuru || 'Siti Aminah, S.Pd'}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">NUPTK. 8234 7542 0928 003</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="font-sans max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* 1. Page Header (No-Print) */}
      <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 flex items-center gap-2">
            <FileText className="h-6 w-6 text-emerald-600" />
            Rekapitulasi Kehadiran Siswa
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Pantau ringkasan statistik kehadiran berkala, ekspor laporan resmi kelas ke Excel, atau cetak ke PDF.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase mb-1">Kelas</span>
            {availableClasses.length === 1 ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl px-3 py-2 shadow-sm">
                {availableClasses[0].name}
              </div>
            ) : (
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none pr-8 cursor-pointer relative"
              >
                {availableClasses.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase mb-1">Tanggal Mulai</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none"
            />
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase mb-1">Tanggal Selesai</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2. Overview Stats (No-Print) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 no-print">
        <div className="bg-white border border-slate-150 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Rata-rata Kehadiran</span>
            <span className="text-3xl font-extrabold text-slate-900 mt-1 block">{overall.avgPercentage}%</span>
            <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
              <TrendingUp className="h-3 w-3" /> Target Sekolah: &gt;90%
            </span>
          </div>
          <div className={`p-4 rounded-2xl ${overall.avgPercentage >= 90 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
            <CheckCircle className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-slate-950 text-white p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Sakit Total</span>
            <span className="text-3xl font-extrabold text-white mt-1 block">{overall.totalSakit}</span>
            <span className="text-[10px] text-slate-400 mt-1 block">Dengan surat keterangan</span>
          </div>
          <div className="bg-slate-900 p-3 rounded-xl text-blue-400 font-bold">S</div>
        </div>

        <div className="bg-white border border-slate-150 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Izin Total</span>
            <span className="text-3xl font-extrabold text-slate-900 mt-1 block">{overall.totalIzin}</span>
            <span className="text-[10px] text-slate-400 mt-1 block">Disetujui Guru Kelas</span>
          </div>
          <div className="bg-amber-50 p-3 rounded-xl text-amber-600 font-bold">I</div>
        </div>

        <div className="bg-white border border-slate-150 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Alpa Total</span>
            <span className={`text-3xl font-extrabold mt-1 block ${overall.totalAlpa > 0 ? 'text-rose-600' : 'text-slate-900'}`}>{overall.totalAlpa}</span>
            <span className="text-[10px] text-slate-400 mt-1 block">Tanpa keterangan sah</span>
          </div>
          <div className="bg-rose-50 p-3 rounded-xl text-rose-600 font-bold">A</div>
        </div>
      </div>

      {/* 3. Main Table Card (No-Print) */}
      <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden no-print">
        {/* Table Header Controls */}
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/50">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 flex-1 w-full">
            {/* View Mode Selector */}
            <div className="flex bg-slate-200/60 p-1 rounded-xl shadow-xs border border-slate-200 self-stretch sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex-1 sm:flex-none ${
                  viewMode === 'table'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Tabel Kehadiran
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex-1 sm:flex-none ${
                  viewMode === 'preview'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Pratinjau Laporan Resmi
              </button>
            </div>

            {viewMode === 'table' && (
              <div className="relative w-full sm:max-w-xs">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  placeholder="Cari siswa berdasarkan nama/NIS..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-white border border-slate-200 text-slate-800 text-xs rounded-xl pl-9 pr-3 py-2 w-full focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex gap-2.5 self-stretch sm:self-auto justify-end">
            {/* Print/Save to PDF Button */}
            <button
              onClick={handlePrintPDF}
              className="flex items-center gap-2 px-4 py-2 border border-slate-200 hover:border-emerald-500 text-slate-700 hover:text-emerald-700 bg-white hover:bg-emerald-50/30 rounded-xl transition-all duration-150 text-xs font-bold shadow-sm cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Cetak Laporan PDF
            </button>

            {/* Export CSV/Excel Button */}
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all duration-150 text-xs font-bold shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Ekspor Format Excel
            </button>
          </div>
        </div>

        {/* Table / Preview Body */}
        {viewMode === 'preview' ? (
          <div className="p-4 sm:p-8 bg-slate-100/60 min-h-[500px]">
            {/* Tips banner */}
            <div className="max-w-4xl mx-auto mb-6 bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex items-start gap-3 text-emerald-800">
              <span className="text-xl">ℹ️</span>
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wide">Tips Cetak Laporan</h4>
                <p className="text-xs font-semibold mt-1 text-emerald-700/90 leading-relaxed">
                  Ini adalah pratinjau langsung laporan rekapitulasi kehadiran siswa SDN Menteng Atas 05 sesuai standar fisik kertas. 
                  Gunakan tombol <strong>Cetak Laporan PDF</strong> di atas untuk langsung mengunduh/mencetak dokumen resmi ini. 
                  Jika jendela cetak terhambat oleh batasan platform, silakan klik tombol <strong>Buka di Tab Baru</strong> di sudut kanan atas browser Anda.
                </p>
              </div>
            </div>

            {/* Simulated Live Preview of Official Formal Report */}
            {renderFormalReport(true)}
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <svg className="animate-spin h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-xs font-semibold text-slate-500 mt-2">Merekap data kehadiran otomatis...</span>
          </div>
        ) : filteredStats.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">Tidak ada data rekapitulasi</p>
            <p className="text-xs text-slate-400 mt-1">Coba atur tanggal atau daftarkan siswa ke kelas ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-400 uppercase tracking-wider w-16">No</th>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-400 uppercase tracking-wider w-32">NIS</th>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Nama Lengkap</th>
                  <th scope="col" className="px-6 py-3.5 text-center text-xs font-bold text-slate-400 uppercase tracking-wider w-24">Hadir</th>
                  <th scope="col" className="px-6 py-3.5 text-center text-xs font-bold text-slate-400 uppercase tracking-wider w-24">Sakit</th>
                  <th scope="col" className="px-6 py-3.5 text-center text-xs font-bold text-slate-400 uppercase tracking-wider w-24">Izin</th>
                  <th scope="col" className="px-6 py-3.5 text-center text-xs font-bold text-slate-400 uppercase tracking-wider w-24">Alpa</th>
                  <th scope="col" className="px-6 py-3.5 text-center text-xs font-bold text-slate-400 uppercase tracking-wider w-32">Pendataan</th>
                  <th scope="col" className="px-6 py-3.5 text-right text-xs font-bold text-slate-400 uppercase tracking-wider w-40">Persentase</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                {filteredStats.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-semibold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-mono font-bold text-slate-700">
                      {s.nis}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className={`inline-block w-2 h-2 rounded-full ${
                          s.gender === 'L' ? 'bg-indigo-400' : 'bg-pink-400'
                        }`} />
                        <span className="text-xs font-extrabold text-slate-900">{s.name}</span>
                        <span className="text-[9px] text-slate-400 font-bold uppercase">({s.gender})</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-xs font-bold text-slate-800">
                      {s.hadir}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-xs font-bold text-blue-600">
                      {s.sakit}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-xs font-bold text-amber-600">
                      {s.izin}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-xs font-bold text-rose-600">
                      {s.alpa}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-xs text-slate-500">
                      {s.totalDays} hari
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-xs">
                      <span className={`inline-block px-2 py-1 rounded-md font-extrabold ${
                        s.percentage >= 90
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                          : s.percentage >= 75
                          ? 'bg-amber-50 text-amber-700 border border-amber-100'
                          : 'bg-rose-50 text-rose-700 border border-rose-100'
                      }`}>
                        {s.percentage}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. FORMAL PDF PRINT MODE VIEW (Only visible when printing) */}
      <div className="print-only">
        {renderFormalReport(false)}
      </div>
    </div>
  );
}
