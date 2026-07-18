/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  Users, 
  Check, 
  AlertTriangle, 
  Clock, 
  Smile, 
  FileText, 
  CheckSquare, 
  X,
  Search,
  Filter,
  UserCheck
} from 'lucide-react';
import { User, Student, Class, Attendance, AttendanceStatus } from '../types';

interface TeacherDashboardProps {
  user: User;
  classes: Class[];
  students: Student[];
  onAttendanceSaved: () => void;
}

export default function TeacherDashboard({ user, classes, students, onAttendanceSaved }: TeacherDashboardProps) {
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => {
    // Default to 2026-07-15 as per environment date context, or fall back
    return '2026-07-15';
  });
  
  const [searchTerm, setSearchTerm] = useState('');
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, { status: AttendanceStatus; notes: string }>>({});
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedStatus, setSavedStatus] = useState<{ isSaved: boolean; updatedBy?: string; updatedAt?: string }>({ isSaved: false });

  // Filter classes available for the logged-in user
  const availableClasses = user.role === 'guru' && user.classId
    ? classes.filter(c => c.id === user.classId)
    : classes;

  // Filter students based on selected class and search term
  const filteredStudents = students.filter(s => {
    const matchClass = s.classId === selectedClassId;
    const matchSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.nis.includes(searchTerm);
    return matchClass && matchSearch;
  });

  // Automatically select first class if none selected
  useEffect(() => {
    if (availableClasses.length > 0 && (!selectedClassId || !availableClasses.some(c => c.id === selectedClassId))) {
      setSelectedClassId(availableClasses[0].id);
    }
  }, [availableClasses, selectedClassId]);

  // Load existing attendance for class and date
  useEffect(() => {
    if (!selectedClassId || !selectedDate) return;

    const fetchAttendance = async () => {
      setFetching(true);
      setError(null);
      setSaveSuccess(false);
      try {
        const response = await fetch(`/api/attendance?date=${selectedDate}&classId=${selectedClassId}`);
        if (!response.ok) throw new Error('Gagal memuat data kehadiran');
        const data: Attendance[] = await response.json();

        // Map existing attendance to records state
        const mappedRecords: Record<string, { status: AttendanceStatus; notes: string }> = {};
        
        // Initialize all students in this class to Present ('H') by default
        const classStudents = students.filter(s => s.classId === selectedClassId);
        classStudents.forEach(s => {
          mappedRecords[s.id] = { status: 'H', notes: '' };
        });

        // Overlay existing attendance records
        let hasRecords = false;
        let lastUpdatedBy = '';
        let lastUpdatedAt = '';

        data.forEach(item => {
          mappedRecords[item.studentId] = {
            status: item.status,
            notes: item.notes || ''
          };
          hasRecords = true;
          lastUpdatedBy = item.updatedBy;
          lastUpdatedAt = new Date(item.updatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date(item.updatedAt).toLocaleDateString('id-ID');
        });

        setAttendanceRecords(mappedRecords);
        setSavedStatus({
          isSaved: hasRecords,
          updatedBy: lastUpdatedBy,
          updatedAt: lastUpdatedAt
        });
      } catch (err: any) {
        setError(err.message || 'Error memuat data kehadiran');
      } finally {
        setFetching(false);
      }
    };

    fetchAttendance();
  }, [selectedClassId, selectedDate, students]);

  // Set single student status
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceRecords(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status
      }
    }));
  };

  // Set single student notes
  const handleNotesChange = (studentId: string, notes: string) => {
    setAttendanceRecords(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        notes
      }
    }));
  };

  // Shortcut to set all filtered students to Present
  const handleMarkAllPresent = () => {
    const updated = { ...attendanceRecords };
    filteredStudents.forEach(student => {
      updated[student.id] = {
        ...updated[student.id],
        status: 'H'
      };
    });
    setAttendanceRecords(updated);
  };

  // Save attendance
  const handleSaveAttendance = async () => {
    setLoading(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const recordsToSave = Object.entries(attendanceRecords).map(([studentId, data]) => {
        const record = data as { status: AttendanceStatus; notes: string };
        return {
          studentId,
          date: selectedDate,
          status: record.status,
          notes: record.notes.trim() || undefined
        };
      });

      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records: recordsToSave,
          user: {
            name: user.name,
            role: user.role
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Gagal menyimpan kehadiran');
      }

      setSaveSuccess(true);
      setSavedStatus({
        isSaved: true,
        updatedBy: user.name,
        updatedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' - Hari ini'
      });
      
      // Callback to refresh other data if needed
      if (onAttendanceSaved) {
        onAttendanceSaved();
      }

      // Automatically clear success banner after 4 seconds
      setTimeout(() => {
        setSaveSuccess(false);
      }, 4000);
    } catch (err: any) {
      setError(err.message || 'Error menyimpan data kehadiran');
    } finally {
      setLoading(false);
    }
  };

  // Status statistics for the currently rendered list
  const getSelectedStats = () => {
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;

    filteredStudents.forEach(s => {
      const rec = attendanceRecords[s.id];
      if (rec) {
        if (rec.status === 'H') hadir++;
        if (rec.status === 'S') sakit++;
        if (rec.status === 'I') izin++;
        if (rec.status === 'A') alpa++;
      }
    });

    return { hadir, sakit, izin, alpa, total: filteredStudents.length };
  };

  const stats = getSelectedStats();

  return (
    <div className="font-sans max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 flex items-center gap-2">
            <Users className="h-6 w-6 text-emerald-600" />
            Input Kehadiran Siswa
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Lakukan pendataan kehadiran siswa harian secara berkala dan simpan perubahan langsung ke database.
          </p>
        </div>
        
        {/* Date and Class Selector Panel */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
              <Calendar className="h-4 w-4" />
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-sm font-semibold rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
              <Filter className="h-4 w-4" />
            </span>
            {availableClasses.length === 1 ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl pl-9 pr-4 py-2.5 shadow-sm">
                Kelas: {availableClasses[0].name}
              </div>
            ) : (
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-sm font-semibold rounded-xl pl-9 pr-8 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none cursor-pointer"
              >
                {availableClasses.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Statistics Banner & Table */}
      {selectedClassId && (
        <div className="space-y-6">
          {/* Attendance Status Alerts & Overview Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-150 p-4 rounded-xl flex items-center gap-3 shadow-sm">
              <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-lg">
                <Smile className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">Hadir</span>
                <span className="text-xl font-bold text-slate-900">{stats.hadir} <span className="text-xs font-normal text-slate-500">siswa</span></span>
              </div>
            </div>

            <div className="bg-white border border-slate-150 p-4 rounded-xl flex items-center gap-3 shadow-sm">
              <div className="p-2.5 bg-blue-50 text-blue-700 rounded-lg">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">Sakit (S)</span>
                <span className="text-xl font-bold text-slate-900">{stats.sakit} <span className="text-xs font-normal text-slate-500">siswa</span></span>
              </div>
            </div>

            <div className="bg-white border border-slate-150 p-4 rounded-xl flex items-center gap-3 shadow-sm">
              <div className="p-2.5 bg-amber-50 text-amber-700 rounded-lg">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">Izin (I)</span>
                <span className="text-xl font-bold text-slate-900">{stats.izin} <span className="text-xs font-normal text-slate-500">siswa</span></span>
              </div>
            </div>

            <div className="bg-white border border-slate-150 p-4 rounded-xl flex items-center gap-3 shadow-sm">
              <div className="p-2.5 bg-rose-50 text-rose-700 rounded-lg">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">Alpa (A)</span>
                <span className="text-xl font-bold text-slate-900">{stats.alpa} <span className="text-xs font-normal text-slate-500">siswa</span></span>
              </div>
            </div>

            <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white p-4 rounded-xl flex items-center gap-3 shadow-sm">
              <div className="p-2.5 bg-slate-800 text-emerald-400 rounded-lg">
                <CheckSquare className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">Status Form</span>
                <span className={`text-xs font-extrabold px-2 py-0.5 rounded uppercase inline-block ${
                  savedStatus.isSaved ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {savedStatus.isSaved ? 'Tersimpan' : 'Belum Diisi'}
                </span>
              </div>
            </div>
          </div>

          {/* Action alerts: Saved Success / Error */}
          {saveSuccess && (
            <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-xl flex justify-between items-center shadow-sm">
              <div className="flex items-center gap-2">
                <Check className="h-5 w-5 text-emerald-600" />
                <p className="text-sm font-semibold text-emerald-800">
                  Data kehadiran berhasil disimpan ke dalam database secara permanen!
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl flex justify-between items-center shadow-sm">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-600" />
                <p className="text-sm font-semibold text-rose-800">{error}</p>
              </div>
            </div>
          )}

          {/* Table / List Panel */}
          <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden">
            {/* Table Utilities: Search & Shortcuts */}
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
              <div className="relative flex-1 max-w-md">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  placeholder="Cari siswa berdasarkan nama atau NIS..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-white border border-slate-200 text-slate-800 text-xs rounded-xl pl-9 pr-3 py-2 w-full focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="flex items-center gap-1.5 px-3 py-2 border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100/70 rounded-xl transition-all duration-150 text-xs font-bold shadow-sm"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Pilih Semua Hadir (H)
                </button>
              </div>
            </div>

            {/* Attendance Roster */}
            {fetching ? (
              <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                <svg className="animate-spin h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span className="text-xs font-semibold text-slate-500 mt-2">Sinkronisasi status kehadiran siswa...</span>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">Tidak ada data siswa</p>
                <p className="text-xs text-slate-400 mt-1">Coba sesuaikan pilihan kelas atau cari nama siswa yang lain.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100">
                  <thead className="bg-slate-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider w-16">No</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider w-32">NIS</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Nama Lengkap</th>
                      <th scope="col" className="px-6 py-3 scope-col text-center text-xs font-bold text-slate-400 uppercase tracking-wider w-80">Pilih Status Kehadiran (Sentuh/Klik)</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Catatan Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-100">
                    {filteredStudents.map((student, idx) => {
                      const record = attendanceRecords[student.id] || { status: 'H', notes: '' };
                      return (
                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-xs font-semibold text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-xs font-mono font-bold text-slate-700">
                            {student.nis}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className={`inline-block w-2.5 h-2.5 rounded-full ${
                                student.gender === 'L' ? 'bg-indigo-400' : 'bg-pink-400'
                              }`} title={student.gender === 'L' ? 'Laki-laki' : 'Perempuan'} />
                              <span className="text-xs font-extrabold text-slate-900">{student.name}</span>
                              <span className="text-[10px] text-slate-400 uppercase font-bold">({student.gender})</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {/* Attendance Selector Buttons (44px target sizes for accessibility) */}
                            <div className="flex justify-center items-center gap-1 bg-slate-100 p-1.5 rounded-xl max-w-[280px] mx-auto border border-slate-200">
                              <button
                                type="button"
                                onClick={() => handleStatusChange(student.id, 'H')}
                                className={`flex-1 py-1.5 px-3.5 rounded-lg text-xs font-extrabold transition-all duration-150 min-h-[38px] ${
                                  record.status === 'H'
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100'
                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
                                }`}
                              >
                                H
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(student.id, 'S')}
                                className={`flex-1 py-1.5 px-3.5 rounded-lg text-xs font-extrabold transition-all duration-150 min-h-[38px] ${
                                  record.status === 'S'
                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100'
                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
                                }`}
                              >
                                S
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(student.id, 'I')}
                                className={`flex-1 py-1.5 px-3.5 rounded-lg text-xs font-extrabold transition-all duration-150 min-h-[38px] ${
                                  record.status === 'I'
                                    ? 'bg-amber-500 text-white shadow-md shadow-amber-100'
                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
                                }`}
                              >
                                I
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(student.id, 'A')}
                                className={`flex-1 py-1.5 px-3.5 rounded-lg text-xs font-extrabold transition-all duration-150 min-h-[38px] ${
                                  record.status === 'A'
                                    ? 'bg-rose-600 text-white shadow-md shadow-rose-100'
                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
                                }`}
                              >
                                A
                              </button>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <input
                              type="text"
                              placeholder={
                                record.status === 'H' ? 'Hadir tepat waktu' : 
                                record.status === 'S' ? 'Masukkan alasan sakit...' :
                                record.status === 'I' ? 'Masukkan keterangan izin...' : 'Alpa (tanpa keterangan)'
                              }
                              value={record.notes}
                              onChange={(e) => handleNotesChange(student.id, e.target.value)}
                              className="bg-slate-50/50 hover:bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer Form Button Controls */}
            <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-50/30">
              <div className="text-slate-400 text-xs font-medium flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {savedStatus.isSaved ? (
                  <span>
                    Terakhir diperbarui oleh <strong>{savedStatus.updatedBy}</strong> jam {savedStatus.updatedAt}
                  </span>
                ) : (
                  <span>Formulir kehadiran ini belum disimpan ke database hari ini.</span>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={loading || fetching || filteredStudents.length === 0}
                  onClick={handleSaveAttendance}
                  className="flex items-center justify-center gap-2 px-6 py-3 border border-transparent rounded-xl shadow-md text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-all duration-150 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Menyimpan Kehadiran...
                    </>
                  ) : (
                    <>
                      <Check className="h-5 w-5" />
                      Simpan Seluruh Kehadiran
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
