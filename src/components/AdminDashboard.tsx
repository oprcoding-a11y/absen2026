/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Users, 
  School, 
  Settings, 
  Terminal, 
  Database, 
  CloudLightning,
  Plus, 
  Edit2, 
  Trash2, 
  Check, 
  AlertTriangle,
  UserPlus,
  BookOpen,
  FileCode,
  Download,
  Copy,
  Activity,
  ArrowRight,
  RefreshCw,
  Lock,
  Smartphone,
  Globe,
  X,
  Upload,
  Clipboard,
  FileSpreadsheet,
  Sparkles,
  HelpCircle,
  Search,
  Calendar,
  Bell,
  Clock,
  UserCheck,
  XCircle
} from 'lucide-react';
import { 
  User, 
  Class, 
  Student, 
  SchoolSettings, 
  ActivityLog, 
  SyncConfig 
} from '../types';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell
} from 'recharts';

interface AdminDashboardProps {
  user: User;
  classes: Class[];
  students: Student[];
  settings: SchoolSettings;
  onDataChanged: () => void;
}

type AdminTab = 'ringkasan' | 'kelola_data' | 'pengaturan_sekolah' | 'db_api_sync';
type ManageDataSubTab = 'kelas' | 'siswa' | 'pengguna';

export default function AdminDashboard({ user, classes, students, settings, onDataChanged }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('ringkasan');
  const [subTab, setSubTab] = useState<ManageDataSubTab>('siswa');

  // School Settings form states
  const [settingsForm, setSettingsForm] = useState<SchoolSettings>({ ...settings });
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Sync sandbox states
  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);
  
  // Real-time Logs
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  // CRUD Dialog/State managers
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Class CRUD states
  const [newClassName, setNewClassName] = useState('');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingClassName, setEditingClassName] = useState('');

  // Student CRUD states
  const [newStudentNis, setNewStudentNis] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGender, setNewStudentGender] = useState<'L' | 'P'>('L');
  const [newStudentClassId, setNewStudentClassId] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingStudent, setEditingStudent] = useState<Partial<Student>>({});

  // Student bulk CRUD states
  const [studentRegMode, setStudentRegMode] = useState<'satuan' | 'kolektif'>('satuan');
  const [bulkText, setBulkText] = useState('');
  const [bulkClassIdDefault, setBulkClassIdDefault] = useState('');
  const [parsedBulkStudents, setParsedBulkStudents] = useState<{
    nis: string;
    name: string;
    gender: 'L' | 'P';
    className: string;
    resolvedClassId: string;
    status: 'valid' | 'invalid';
    error?: string;
  }[]>([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkImportResult, setBulkImportResult] = useState<{ added: number; skipped: string[] } | null>(null);

  const handleParseBulkText = (text: string) => {
    setBulkText(text);
    setBulkImportResult(null);
    if (!text.trim()) {
      setParsedBulkStudents([]);
      return;
    }

    const rows = text.split(/\r?\n/);
    const parsedList: typeof parsedBulkStudents = [];

    rows.forEach((row) => {
      const trimmed = row.trim();
      if (!trimmed) return;

      // split by tab, comma, or semicolon
      const cols = trimmed.split(/\t|,|;/).map(c => c.trim().replace(/^["']|["']$/g, ""));
      if (cols.length === 0 || (cols.length === 1 && !cols[0])) return;

      const rawNis = cols[0] || '';
      const name = cols[1] || '';
      const rawGender = cols[2] || '';
      const rawClass = cols[3] || '';

      const nis = rawNis.replace(/\s+/g, '');
      let status: 'valid' | 'invalid' = 'valid';
      let error = '';

      if (!nis) {
        status = 'invalid';
        error = 'NIS wajib diisi';
      } else if (!/^\d+$/.test(nis)) {
        status = 'invalid';
        error = 'NIS harus angka';
      }

      if (status === 'valid' && !name) {
        status = 'invalid';
        error = 'Nama wajib diisi';
      }

      let gender: 'L' | 'P' = 'L';
      const cleanGender = rawGender.toUpperCase();
      if (cleanGender.startsWith('P') || cleanGender === 'PEREMPUAN') {
        gender = 'P';
      } else if (cleanGender.startsWith('L') || cleanGender === 'LAKI' || cleanGender === 'LAKI-LAKI') {
        gender = 'L';
      } else if (cleanGender) {
        status = 'invalid';
        error = 'Jenis kelamin tidak valid (gunakan L / P)';
      }

      let resolvedClassId = '';
      let classNameDisplay = rawClass;
      
      if (rawClass) {
        const matchedClass = classes.find(c => 
          c.name.toLowerCase() === rawClass.toLowerCase() || 
          c.id.toLowerCase() === rawClass.toLowerCase()
        );
        if (matchedClass) {
          resolvedClassId = matchedClass.id;
          classNameDisplay = matchedClass.name;
        } else {
          resolvedClassId = bulkClassIdDefault || (classes[0]?.id || '');
          classNameDisplay = `${rawClass} ⚠️ (Dialihkan ke ${classes.find(c => c.id === resolvedClassId)?.name || 'Default'})`;
        }
      } else {
        resolvedClassId = bulkClassIdDefault || (classes[0]?.id || '');
        classNameDisplay = `${classes.find(c => c.id === resolvedClassId)?.name || 'Default'} (Gunakan Default)`;
      }

      parsedList.push({
        nis,
        name,
        gender,
        className: classNameDisplay,
        resolvedClassId,
        status,
        error: error || undefined
      });
    });

    setParsedBulkStudents(parsedList);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleParseBulkText(text);
    };
    reader.readAsText(file);
  };

  const handleExecuteBulkImport = async () => {
    if (parsedBulkStudents.length === 0) return;
    
    const invalidCount = parsedBulkStudents.filter(s => s.status === 'invalid').length;
    if (invalidCount > 0) {
      setErrorMsg(`Ada ${invalidCount} baris data yang bermasalah. Harap perbaiki sebelum mengimpor.`);
      return;
    }

    setBulkImporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload = parsedBulkStudents.map(s => ({
        nis: s.nis,
        name: s.name,
        gender: s.gender,
        classId: s.resolvedClassId
      }));

      const r = await fetch('/api/students/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: payload })
      });

      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal mengimpor data secara massal');

      setBulkImportResult({
        added: data.added,
        skipped: data.skipped || []
      });

      if (data.added > 0) {
        setSuccessMsg(`Berhasil mengimpor ${data.added} siswa baru.`);
        setBulkText('');
        setParsedBulkStudents([]);
        onDataChanged();
        fetchLogs();
      } else {
        setErrorMsg(`Impor selesai: Semua siswa (${data.skipped?.length || 0} siswa) dilewati karena sudah terdaftar.`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat mengimpor data');
    } finally {
      setBulkImporting(false);
    }
  };

  // User accounts CRUD states
  const [usersList, setUsersList] = useState<User[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newUserNameDisplay, setNewUserNameDisplay] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'guru'>('guru');
  const [newUserClassId, setNewUserClassId] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Editing state variables
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'guru'>('guru');
  const [editClassId, setEditClassId] = useState('');
  const [editPassword, setEditPassword] = useState('');

  // Copy indicator for SQL schema
  const [sqlCopied, setSqlCopied] = useState(false);
  const [rawSqlSchema, setRawSqlSchema] = useState('');

  // Sync inputs
  const [syncUrl, setSyncUrl] = useState('');
  const [syncToken, setSyncToken] = useState('');

  // Search and Filter states
  const [searchSiswa, setSearchSiswa] = useState('');
  const [filterClassSiswa, setFilterClassSiswa] = useState('');
  const [searchKelas, setSearchKelas] = useState('');
  const [searchPengguna, setSearchPengguna] = useState('');
  const [filterRolePengguna, setFilterRolePengguna] = useState('');

  // Attendance Monitoring states
  const [selectedMonitoringDate, setSelectedMonitoringDate] = useState('2026-07-15');
  const [monitoringAttendance, setMonitoringAttendance] = useState<any[]>([]);
  const [monitoringLoading, setMonitoringLoading] = useState(false);
  const [monitoringFilter, setMonitoringFilter] = useState<'all' | 'not_submitted' | 'submitted'>('all');
  const [sendingReminderClassId, setSendingReminderClassId] = useState<string | null>(null);
  const [reminderSuccessMsg, setReminderSuccessMsg] = useState<string | null>(null);

  // Recharts Chart states
  const [chartType, setChartType] = useState<'trend' | 'class'>('trend');
  const [historicalAttendance, setHistoricalAttendance] = useState<any[]>([]);
  const [historicalLoading, setHistoricalLoading] = useState(false);

  const fetchMonitoringAttendance = async () => {
    setMonitoringLoading(true);
    try {
      const r = await fetch(`/api/attendance?date=${selectedMonitoringDate}`);
      if (r.ok) {
        const data = await r.json();
        setMonitoringAttendance(data);
      }
    } catch (e) {
      console.error('Failed to fetch monitoring attendance:', e);
    } finally {
      setMonitoringLoading(false);
    }
  };

  const fetchHistoricalAttendance = async () => {
    setHistoricalLoading(true);
    try {
      const r = await fetch('/api/attendance');
      if (r.ok) {
        const data = await r.json();
        setHistoricalAttendance(data);
      }
    } catch (e) {
      console.error('Failed to fetch historical attendance:', e);
    } finally {
      setHistoricalLoading(false);
    }
  };

  // Hydrate monitoring attendance
  useEffect(() => {
    if (activeTab === 'ringkasan') {
      fetchMonitoringAttendance();
      fetchHistoricalAttendance();
    }
  }, [selectedMonitoringDate, activeTab, classes, students]);

  // Hydrate all data
  useEffect(() => {
    setSettingsForm({ ...settings });
    fetchUsers();
    fetchLogs();
    fetchSyncConfig();
    fetchRawSqlSchema();
  }, [settings, activeTab]);

  const fetchUsers = async () => {
    try {
      const r = await fetch('/api/users');
      if (r.ok) {
        const data = await r.json();
        setUsersList(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLogs = async () => {
    try {
      const r = await fetch('/api/logs');
      if (r.ok) {
        const data = await r.json();
        setLogs(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSyncConfig = async () => {
    try {
      const r = await fetch('/api/sync');
      if (r.ok) {
        const data: SyncConfig = await r.json();
        setSyncConfig(data);
        setSyncUrl(data.apiUrl);
        setSyncToken(data.apiToken);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchRawSqlSchema = async () => {
    try {
      const r = await fetch('/api/db/schema');
      if (r.ok) {
        const text = await r.text();
        setRawSqlSchema(text);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(rawSqlSchema);
    setSqlCopied(true);
    setTimeout(() => setSqlCopied(false), 2000);
  };

  // ==========================================
  // School Settings Update Handler
  // ==========================================
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSuccess(false);
    setSettingsError(null);

    try {
      const r = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: settingsForm,
          user: {
            role: user.role,
            name: user.name
          }
        })
      });

      if (!r.ok) {
        const err = await r.json();
        throw new Error(err.error || 'Gagal menyimpan pengaturan');
      }

      setSettingsSuccess(true);
      onDataChanged();
      fetchLogs();
      setTimeout(() => setSettingsSuccess(false), 4000);
    } catch (err: any) {
      setSettingsError(err.message || 'Gagal menyimpan data');
    } finally {
      setSavingSettings(false);
    }
  };

  // ==========================================
  // CRUD Actions for Classes
  // ==========================================
  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch('/api/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newClassName.trim() })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal menambahkan kelas');
      
      setNewClassName('');
      setSuccessMsg(`Kelas ${data.data.name} berhasil ditambahkan!`);
      onDataChanged();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUpdateClass = async (id: string) => {
    if (!editingClassName.trim()) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch(`/api/classes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editingClassName.trim() })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal mengubah kelas');

      setEditingClassId(null);
      setEditingClassName('');
      setSuccessMsg('Nama kelas berhasil diperbarui!');
      onDataChanged();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus kelas ini?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch(`/api/classes/${id}`, { method: 'DELETE' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal menghapus kelas');

      setSuccessMsg('Kelas berhasil dihapus!');
      onDataChanged();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  // ==========================================
  // CRUD Actions for Students
  // ==========================================
  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentNis || !newStudentName || !newStudentClassId) {
      setErrorMsg('Semua kolom data siswa wajib diisi!');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nis: newStudentNis,
          name: newStudentName,
          gender: newStudentGender,
          classId: newStudentClassId
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal mendaftarkan siswa');

      setNewStudentNis('');
      setNewStudentName('');
      setSuccessMsg(`Siswa ${data.data.name} berhasil terdaftar.`);
      onDataChanged();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUpdateStudent = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch(`/api/students/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingStudent)
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal memperbarui siswa');

      setEditingStudentId(null);
      setEditingStudent({});
      setSuccessMsg('Profil siswa berhasil diperbarui!');
      onDataChanged();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus data siswa ini secara permanen?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch(`/api/students/${id}`, { method: 'DELETE' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal menghapus siswa');

      setSuccessMsg('Siswa dan riwayat kehadirannya berhasil dihapus.');
      onDataChanged();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  // ==========================================
  // CRUD Actions for User Accounts
  // ==========================================
  const handleAddUserAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newUserNameDisplay.trim()) {
      setErrorMsg('Isian Form Akun tidak boleh kosong!');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername.trim(),
          name: newUserNameDisplay.trim(),
          role: newUserRole,
          classId: newUserRole === 'guru' ? newUserClassId : undefined,
          password: newPassword.trim() || undefined
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal membuat pengguna');

      const createdPassword = newPassword.trim() || (data.data.role === 'admin' ? 'admin123' : 'guru123');

      setNewUsername('');
      setNewUserNameDisplay('');
      setNewPassword('');
      setSuccessMsg(`Akun ${data.data.name} (${data.data.role}) berhasil dibuat! Sandi: ${createdPassword}`);
      fetchUsers();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteUserAccount = async (id: string) => {
    if (!confirm('Hapus akun ini?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const r = await fetch(`/api/users/${id}`, { method: 'DELETE' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal menghapus akun');

      setSuccessMsg('Akun pengguna berhasil dihapus dari sistem.');
      fetchUsers();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUserClassChange = async (userId: string, classId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const r = await fetch(`/api/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId: classId || null })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal memperbarui kelas guru');

      setSuccessMsg(`Tugas kelas untuk @${data.data.username} berhasil diperbarui.`);
      fetchUsers();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const startEditUser = (u: User) => {
    setEditingUserId(u.id);
    setEditUsername(u.username);
    setEditName(u.name);
    setEditRole(u.role);
    setEditClassId(u.classId || '');
    setEditPassword('');
  };

  const cancelEditUser = () => {
    setEditingUserId(null);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUsername.trim() || !editName.trim()) {
      setErrorMsg('Username dan Nama Pengguna tidak boleh kosong!');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload: any = {
        username: editUsername.trim().toLowerCase(),
        name: editName.trim(),
        role: editRole,
        classId: editRole === 'guru' ? (editClassId || null) : null
      };
      if (editPassword.trim()) {
        payload.password = editPassword.trim();
      }
      const r = await fetch(`/api/users/${editingUserId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Gagal memperbarui pengguna');

      setSuccessMsg(`Akun @${data.data.username} berhasil diperbarui.`);
      setEditingUserId(null);
      fetchUsers();
      fetchLogs();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  // ==========================================
  // API Sync Trigger
  // ==========================================
  const handleRunSync = async () => {
    setSyncing(true);
    setSyncSuccess(false);
    
    // Save current fields first
    try {
      await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiUrl: syncUrl, apiToken: syncToken })
      });

      // Execute Sync
      const r = await fetch('/api/sync/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user.username })
      });

      if (r.ok) {
        setSyncSuccess(true);
        fetchSyncConfig();
        fetchLogs();
        setTimeout(() => setSyncSuccess(false), 5000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSyncing(false);
    }
  };

  // Auto-fill classId if none set
  useEffect(() => {
    if (classes.length > 0 && !newStudentClassId) {
      setNewStudentClassId(classes[0].id);
    }
    if (classes.length > 0 && !bulkClassIdDefault) {
      setBulkClassIdDefault(classes[0].id);
    }
    if (classes.length > 0 && !newUserClassId) {
      setNewUserClassId(classes[0].id);
    }
  }, [classes, newStudentClassId, bulkClassIdDefault, newUserClassId]);

  // Filtered lists for rendering based on search and select values
  const filteredStudents = students.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(searchSiswa.toLowerCase()) ||
                          student.nis.toLowerCase().includes(searchSiswa.toLowerCase());
    const matchesClass = filterClassSiswa ? student.classId === filterClassSiswa : true;
    return matchesSearch && matchesClass;
  });

  const filteredClasses = classes.filter(c => 
    c.name.toLowerCase().includes(searchKelas.toLowerCase())
  );

  const filteredUsers = usersList.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(searchPengguna.toLowerCase()) ||
                          u.username.toLowerCase().includes(searchPengguna.toLowerCase());
    const matchesRole = filterRolePengguna ? u.role === filterRolePengguna : true;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="font-sans max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Header with Admin Tab Controls and Pusat Bantuan & Kendali */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print pb-2 border-b border-slate-200">
        {/* Admin Tab Controls */}
        <div className="flex overflow-x-auto scrollbar-none gap-1 bg-white p-1 rounded-xl shadow-sm border border-slate-150">
          <button
            onClick={() => setActiveTab('ringkasan')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'ringkasan'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Activity className="h-4 w-4" />
            Dashboard Monitor
          </button>
          <button
            onClick={() => setActiveTab('kelola_data')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'kelola_data'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Users className="h-4 w-4" />
            Kelola Data Sekolah
          </button>
          <button
            onClick={() => setActiveTab('pengaturan_sekolah')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'pengaturan_sekolah'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Settings className="h-4 w-4" />
            Pengaturan Utama
          </button>
          <button
            onClick={() => setActiveTab('db_api_sync')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'db_api_sync'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Database className="h-4 w-4" />
            Skema MySQL & API Sync
          </button>
        </div>

        {/* Pusat Bantuan & Kendali (Compact Layout in Header) */}
        <div className="bg-slate-950 text-white p-2.5 px-4 rounded-xl shadow-md border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          <div>
            <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Pusat Bantuan & Kendali</h4>
            <p className="text-[9px] text-slate-300 leading-none mt-0.5">Administrator Utama</p>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => { setActiveTab('kelola_data'); setSubTab('siswa'); }}
              className="bg-slate-900 hover:bg-slate-850 px-3 py-1.5 rounded-lg text-left border border-slate-800 transition-all cursor-pointer text-[10px] font-bold text-emerald-400 flex items-center gap-1 shrink-0"
            >
              <span>+ Daftarkan Siswa</span>
            </button>
            <button 
              onClick={() => { setActiveTab('kelola_data'); setSubTab('pengguna'); }}
              className="bg-slate-900 hover:bg-slate-850 px-3 py-1.5 rounded-lg text-left border border-slate-800 transition-all cursor-pointer text-[10px] font-bold text-violet-400 flex items-center gap-1 shrink-0"
            >
              <span>+ Buat Akun Guru</span>
            </button>
          </div>
        </div>
      </div>

      {/* =======================================================
          TAB 1: RINGKASAN MONITOR
          ======================================================= */}
      {activeTab === 'ringkasan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Monitor Statistics */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm">
                <h2 className="text-lg font-bold font-display text-slate-900 flex items-center gap-2">
                  <Activity className="h-5 w-5 text-indigo-500" />
                  Status Aktivitas Real-Time
                </h2>
                <p className="text-slate-400 text-xs mt-0.5">Metrik operasional sekolah dan kesiapan database relasional.</p>
                
                <div className="grid grid-cols-3 gap-4 mt-6">
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Kelas</span>
                    <span className="text-2xl font-extrabold text-slate-900 mt-1 block">{classes.length}</span>
                    <span className="text-[9px] text-slate-500 font-medium block mt-1">Grup belajar aktif</span>
                  </div>
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Siswa</span>
                    <span className="text-2xl font-extrabold text-slate-900 mt-1 block">{students.length}</span>
                    <span className="text-[9px] text-slate-500 font-medium block mt-1">NIS Terdaftar unik</span>
                  </div>
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">User Akun</span>
                    <span className="text-2xl font-extrabold text-slate-900 mt-1 block">{usersList.length}</span>
                    <span className="text-[9px] text-slate-500 font-medium block mt-1">Admin & Guru aktif</span>
                  </div>
                </div>

                {/* Server Connection status */}
                <div className="mt-6 border-t border-slate-100 pt-5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-xs font-bold text-slate-700">Koneksi Server API Express</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-100">
                    AKTIF & STABIL
                  </span>
                </div>
              </div>


            </div>

            {/* Real-time Activity Logs Monitoring */}
            <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm flex flex-col h-[400px]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold font-display text-slate-900">Aktivitas Sistem Real-Time</h3>
                  <p className="text-slate-400 text-[10px] mt-0.5">Log tindakan Guru dan Admin langsung.</p>
                </div>
                <button 
                  onClick={fetchLogs} 
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg border border-slate-200"
                  title="Refresh Logs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-4 flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-thin">
                {logs.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-8">Belum ada aktivitas terekam.</p>
                ) : (
                  logs.map(log => (
                    <div key={log.id} className="text-xs border-b border-slate-50 pb-2 flex gap-2">
                      <div className="mt-0.5">
                        <span className={`inline-block w-2 h-2 rounded-full ${
                          log.role === 'admin' ? 'bg-violet-500' : 'bg-emerald-500'
                        }`} />
                      </div>
                      <div className="flex-1">
                        <p className="text-slate-800 font-medium">{log.action}</p>
                        <div className="flex items-center justify-between text-[9px] text-slate-400 mt-1 font-semibold">
                          <span className="uppercase">@{log.username} ({log.role})</span>
                          <span>{new Date(log.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* =======================================================
              TABEL ANALISIS VISUAL KEHADIRAN GURU / KELAS (RECHARTS)
              ======================================================= */}
          {(() => {
            // Helper functions to process historical attendance data
            const getTrendData = () => {
              const datesMap: { [date: string]: { H: number; S: number; I: number; A: number; total: number } } = {};
              
              historicalAttendance.forEach(record => {
                const d = record.date;
                if (!datesMap[d]) {
                  datesMap[d] = { H: 0, S: 0, I: 0, A: 0, total: 0 };
                }
                datesMap[d].total += 1;
                if (record.status === 'H') datesMap[d].H += 1;
                else if (record.status === 'S') datesMap[d].S += 1;
                else if (record.status === 'I') datesMap[d].I += 1;
                else if (record.status === 'A') datesMap[d].A += 1;
              });

              // Convert to sorted array
              return Object.keys(datesMap)
                .sort()
                .map(date => {
                  const info = datesMap[date];
                  const presentRate = info.total > 0 ? Math.round((info.H / info.total) * 100) : 0;
                  const sickRate = info.total > 0 ? Math.round((info.S / info.total) * 100) : 0;
                  const permitRate = info.total > 0 ? Math.round((info.I / info.total) * 100) : 0;
                  const absentRate = info.total > 0 ? Math.round((info.A / info.total) * 100) : 0;

                  // Format date for display: e.g. "10 Jul"
                  const parts = date.split('-');
                  const day = parts[2] ? parseInt(parts[2], 10) : '';
                  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
                  const monthIndex = parts[1] ? parseInt(parts[1], 10) - 1 : -1;
                  const displayDate = day && monthIndex >= 0 ? `${day} ${monthNames[monthIndex]}` : date;

                  return {
                    date,
                    displayDate,
                    Hadir: presentRate,
                    Sakit: sickRate,
                    Izin: permitRate,
                    Alpa: absentRate,
                    total: info.total
                  };
                });
            };

            const getClassComparisonData = () => {
              return classes.map(c => {
                const classStudents = students.filter(s => s.classId === c.id);
                const studentIds = classStudents.map(s => s.id);
                const classRecords = historicalAttendance.filter(rec => studentIds.includes(rec.studentId));
                
                let H = 0;
                let S = 0;
                let I = 0;
                let A = 0;
                const total = classRecords.length;

                classRecords.forEach(rec => {
                  if (rec.status === 'H') H += 1;
                  else if (rec.status === 'S') S += 1;
                  else if (rec.status === 'I') I += 1;
                  else if (rec.status === 'A') A += 1;
                });

                const rate = total > 0 ? Math.round((H / total) * 100) : 0;

                return {
                  name: c.name,
                  attendanceRate: rate,
                  totalStudents: classStudents.length,
                  recordsCount: total,
                  H, S, I, A
                };
              });
            };

            const trendData = getTrendData();
            const classData = getClassComparisonData();

            // Calculate overall insights
            const totalH = trendData.reduce((acc, curr) => acc + (curr.Hadir * curr.total / 100), 0);
            const totalRecordsCount = trendData.reduce((acc, curr) => acc + curr.total, 0);
            const overallAvg = totalRecordsCount > 0 ? Math.round((totalH / totalRecordsCount) * 100) : 0;

            const bestDay = trendData.length > 0 
              ? [...trendData].sort((a, b) => b.Hadir - a.Hadir)[0] 
              : null;

            const bestClass = classData.length > 0 
              ? [...classData].sort((a, b) => b.attendanceRate - a.attendanceRate)[0] 
              : null;

            const lowestClass = classData.length > 0 
              ? [...classData].sort((a, b) => a.attendanceRate - b.attendanceRate)[0] 
              : null;

            // Custom Tooltip renderer inside IIFE
            const CustomChartTooltip = ({ active, payload, label }: any) => {
              if (active && payload && payload.length) {
                if (chartType === 'class') {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-slate-900 text-white p-3 border border-slate-800 rounded-xl shadow-lg text-xs font-sans space-y-2">
                      <p className="font-extrabold text-slate-200 border-b border-slate-800 pb-1 text-[11px] uppercase tracking-wide">
                        {label}
                      </p>
                      <div className="space-y-1 text-[10px] font-semibold">
                        <div className="flex justify-between gap-6">
                          <span className="text-slate-400">Rata-rata Kehadiran:</span>
                          <span className="text-emerald-400 font-bold">{data.attendanceRate}%</span>
                        </div>
                        <div className="flex justify-between gap-6">
                          <span className="text-slate-400">Total Siswa Rombel:</span>
                          <span className="text-slate-200">{data.totalStudents} Siswa</span>
                        </div>
                        <div className="flex justify-between gap-6">
                          <span className="text-slate-400">Total Presensi:</span>
                          <span className="text-slate-200">{data.recordsCount}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1 pt-1.5 border-t border-slate-800 text-center font-bold text-[9px]">
                        <div className="bg-emerald-950/80 text-emerald-400 p-1 rounded">
                          <div>H</div>
                          <div className="font-mono text-xs">{data.H}</div>
                        </div>
                        <div className="bg-blue-950/80 text-blue-400 p-1 rounded">
                          <div>S</div>
                          <div className="font-mono text-xs">{data.S}</div>
                        </div>
                        <div className="bg-amber-950/80 text-amber-400 p-1 rounded">
                          <div>I</div>
                          <div className="font-mono text-xs">{data.I}</div>
                        </div>
                        <div className="bg-rose-950/80 text-rose-400 p-1 rounded">
                          <div>A</div>
                          <div className="font-mono text-xs">{data.A}</div>
                        </div>
                      </div>
                    </div>
                  );
                } else {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-slate-900 text-white p-3 border border-slate-800 rounded-xl shadow-lg text-xs font-sans space-y-2">
                      <p className="font-extrabold text-slate-200 border-b border-slate-800 pb-1 text-[11px] uppercase tracking-wide">
                        Hari: {data.displayDate}
                      </p>
                      <div className="space-y-1 text-[10px] font-semibold">
                        {payload.map((entry: any) => {
                          let colorClass = 'text-slate-200';
                          if (entry.name === 'Hadir') colorClass = 'text-emerald-400';
                          if (entry.name === 'Sakit') colorClass = 'text-sky-400';
                          if (entry.name === 'Izin') colorClass = 'text-amber-400';
                          if (entry.name === 'Alpa') colorClass = 'text-rose-400';

                          return (
                            <div key={entry.name} className="flex justify-between items-center gap-6">
                              <div className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
                                <span className="text-slate-400">{entry.name}:</span>
                              </div>
                              <span className={`${colorClass} font-bold`}>{entry.value}%</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="pt-1 border-t border-slate-800 flex justify-between text-[9px] text-slate-400 font-bold">
                        <span>Database Records:</span>
                        <span className="text-slate-200 font-mono">{data.total} data</span>
                      </div>
                    </div>
                  );
                }
              }
              return null;
            };

            return (
              <div className="bg-white border border-slate-150 rounded-2xl shadow-sm p-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between pb-4 border-b border-slate-100 gap-4">
                  <div>
                    <h3 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-indigo-500" />
                      Visualisasi Tren & Analitis Kehadiran Siswa
                    </h3>
                    <p className="text-slate-400 text-xs mt-0.5">Analisis grafis performa presensi harian secara periodik dan perbandingan rombel kelas.</p>
                  </div>

                  {/* Chart Selector Buttons */}
                  <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 self-start md:self-auto">
                    <button
                      onClick={() => setChartType('trend')}
                      className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        chartType === 'trend' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Tren Kehadiran Harian (%)
                    </button>
                    <button
                      onClick={() => setChartType('class')}
                      className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        chartType === 'class' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Perbandingan Rombel Kelas (%)
                    </button>
                  </div>
                </div>

                {/* Dashboard Metrics Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Rata-rata Kehadiran</span>
                    <span className="text-xl font-extrabold text-emerald-600 mt-1 block">
                      {overallAvg}%
                    </span>
                    <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">Keseluruhan rombel</span>
                  </div>
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Puncak Kehadiran Terbaik</span>
                    <span className="text-xl font-extrabold text-indigo-600 mt-1 block truncate">
                      {bestDay ? `${bestDay.Hadir}%` : '-'}
                    </span>
                    <span className="text-[9px] text-slate-400 font-semibold block mt-0.5 truncate">
                      {bestDay ? `Tanggal ${bestDay.displayDate}` : 'Belum ada data'}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Kelas Kehadiran Tertinggi</span>
                    <span className="text-xl font-extrabold text-violet-600 mt-1 block truncate">
                      {bestClass ? `${bestClass.attendanceRate}%` : '-'}
                    </span>
                    <span className="text-[9px] text-slate-400 font-semibold block mt-0.5 truncate">
                      {bestClass ? `Rombel: ${bestClass.name}` : 'Belum ada data'}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Butuh Perhatian Utama</span>
                    <span className="text-xl font-extrabold text-rose-500 mt-1 block truncate">
                      {lowestClass ? `${lowestClass.attendanceRate}%` : '-'}
                    </span>
                    <span className="text-[9px] text-slate-400 font-semibold block mt-0.5 truncate">
                      {lowestClass ? `Rombel: ${lowestClass.name}` : 'Belum ada data'}
                    </span>
                  </div>
                </div>

                {/* Main Graph Content */}
                <div className="h-[280px] w-full border border-slate-100 rounded-xl p-2 bg-slate-50/30">
                  {historicalLoading ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                      <svg className="animate-spin h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span className="text-xs font-semibold">Memproses data analitis...</span>
                    </div>
                  ) : historicalAttendance.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                      <HelpCircle className="h-8 w-8 text-slate-300 mb-2" />
                      <span>Belum ada data kehadiran terekam di database untuk dianalisis.</span>
                    </div>
                  ) : chartType === 'trend' ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendData} margin={{ top: 15, right: 15, left: -25, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis 
                          dataKey="displayDate" 
                          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis 
                          domain={[0, 100]} 
                          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                          tickFormatter={(val) => `${val}%`}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip content={<CustomChartTooltip />} />
                        <Legend 
                          verticalAlign="top" 
                          height={36} 
                          iconType="circle"
                          iconSize={8}
                          wrapperStyle={{ fontSize: 10, fontWeight: 700 }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="Hadir" 
                          stroke="#10b981" 
                          strokeWidth={3} 
                          dot={{ r: 4, strokeWidth: 1 }}
                          activeDot={{ r: 6 }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="Sakit" 
                          stroke="#3b82f6" 
                          strokeWidth={1.5} 
                          dot={{ r: 2 }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="Izin" 
                          stroke="#f59e0b" 
                          strokeWidth={1.5} 
                          dot={{ r: 2 }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="Alpa" 
                          stroke="#f43f5e" 
                          strokeWidth={2} 
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={classData} margin={{ top: 15, right: 15, left: -25, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis 
                          domain={[0, 100]} 
                          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                          tickFormatter={(val) => `${val}%`}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip content={<CustomChartTooltip />} />
                        <Legend 
                          verticalAlign="top" 
                          height={36} 
                          iconType="circle"
                          iconSize={8}
                          wrapperStyle={{ fontSize: 10, fontWeight: 700 }}
                        />
                        <Bar dataKey="attendanceRate" name="Rata-rata Kehadiran" radius={[4, 4, 0, 0]}>
                          {classData.map((entry, index) => {
                            // Highlight classes with different colors based on their rates
                            let color = '#3b82f6'; // Standard blue
                            if (entry.attendanceRate >= 90) color = '#10b981'; // Emerald
                            else if (entry.attendanceRate < 75) color = '#f43f5e'; // Rose warning
                            return <Cell key={`cell-${index}`} fill={color} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="bg-indigo-50/50 p-3.5 border border-indigo-100 rounded-xl flex items-start gap-2.5">
                  <HelpCircle className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <p className="text-indigo-950 text-[11px] font-medium leading-relaxed">
                    <strong>Tip Analitik Administrasi:</strong> Grafik harian dihitung berdasarkan total akumulasi presensi siswa dari semua kelas yang telah diserahkan oleh guru pada tanggal tersebut. Pastikan seluruh wali kelas melakukan presensi tepat waktu agar grafik laporan bulanan ini tetap akurat.
                  </p>
                </div>
              </div>
            );
          })()}

          {/* TABEL MONITORING KEHADIRAN GURU / KELAS */}
          <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold font-display text-slate-900 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-emerald-600" />
                  Pemantauan Kehadiran Kelas & Guru Harian
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">Pantau status pengisian presensi harian oleh masing-masing wali kelas.</p>
              </div>

              {/* Controls: Date Picker & Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-xl">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="date"
                    value={selectedMonitoringDate}
                    onChange={(e) => setSelectedMonitoringDate(e.target.value)}
                    className="text-xs text-slate-800 font-extrabold focus:outline-none cursor-pointer"
                  />
                </div>

                <div className="flex bg-slate-200/60 p-0.5 rounded-lg border border-slate-200">
                  <button
                    onClick={() => setMonitoringFilter('all')}
                    className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                      monitoringFilter === 'all' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Semua ({classes.length})
                  </button>
                  <button
                    onClick={() => setMonitoringFilter('not_submitted')}
                    className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                      monitoringFilter === 'not_submitted' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Belum Presensi ({classes.filter(c => {
                      const classStudents = students.filter(s => s.classId === c.id);
                      if (classStudents.length === 0) return false;
                      const hasRecords = monitoringAttendance.some(rec => classStudents.some(s => s.id === rec.studentId));
                      return !hasRecords;
                    }).length})
                  </button>
                  <button
                    onClick={() => setMonitoringFilter('submitted')}
                    className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                      monitoringFilter === 'submitted' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Sudah Presensi ({classes.filter(c => {
                      const classStudents = students.filter(s => s.classId === c.id);
                      if (classStudents.length === 0) return false;
                      const hasRecords = monitoringAttendance.some(rec => classStudents.some(s => s.id === rec.studentId));
                      return hasRecords;
                    }).length})
                  </button>
                </div>
              </div>
            </div>

            {/* Success banner for reminder */}
            {reminderSuccessMsg && (
              <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" />
                  {reminderSuccessMsg}
                </span>
                <button onClick={() => setReminderSuccessMsg(null)} className="text-emerald-500 hover:text-emerald-700">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {monitoringLoading ? (
              <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                <svg className="animate-spin h-6 w-6 text-emerald-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span className="text-xs font-semibold">Memuat status kehadiran kelas...</span>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 uppercase tracking-wider text-[10px] font-extrabold border-b border-slate-100">
                      <th className="px-6 py-3 w-12 text-center">No</th>
                      <th className="px-6 py-3">Rombel / Kelas</th>
                      <th className="px-6 py-3">Wali Kelas / Guru</th>
                      <th className="px-6 py-3 text-center">Jumlah Siswa</th>
                      <th className="px-6 py-3 text-center">Status Presensi</th>
                      <th className="px-6 py-3">Waktu Pengisian</th>
                      <th className="px-6 py-3 text-right">Aksi Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const computedClasses = classes.map((c) => {
                        const classStudents = students.filter(s => s.classId === c.id);
                        const teacher = usersList.find(u => u.role === 'guru' && u.classId === c.id);
                        
                        const classAttendance = monitoringAttendance.filter(rec => 
                          classStudents.some(s => s.id === rec.studentId)
                        );
                        
                        const hasSubmitted = classAttendance.length > 0;
                        const firstRecord = hasSubmitted ? classAttendance[0] : null;

                        return {
                          ...c,
                          studentsCount: classStudents.length,
                          teacher,
                          hasSubmitted,
                          submittedCount: classAttendance.length,
                          updatedAt: firstRecord?.updatedAt || null,
                          updatedBy: firstRecord?.updatedBy || null,
                        };
                      });

                      const filtered = computedClasses.filter(c => {
                        if (monitoringFilter === 'not_submitted') return !c.hasSubmitted && c.studentsCount > 0;
                        if (monitoringFilter === 'submitted') return c.hasSubmitted;
                        return true;
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-semibold">
                              Tidak ada kelas yang cocok dengan filter yang dipilih.
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((c, idx) => {
                        return (
                          <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-3.5 text-center text-slate-400 font-mono font-medium">{idx + 1}</td>
                            <td className="px-6 py-3.5">
                              <span className="font-extrabold text-slate-800 text-xs">{c.name}</span>
                            </td>
                            <td className="px-6 py-3.5">
                              {c.teacher ? (
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-800">{c.teacher.name}</span>
                                  <span className="text-[10px] text-slate-400">@{c.teacher.username}</span>
                                </div>
                              ) : (
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-bold rounded-lg border border-amber-150">
                                  Belum Ditugaskan
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-3.5 text-center font-mono font-extrabold text-slate-700">
                              {c.studentsCount} Siswa
                            </td>
                            <td className="px-6 py-3.5 text-center">
                              {c.studentsCount === 0 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                                  <XCircle className="h-3 w-3 text-slate-400" />
                                  Belum Ada Siswa
                                </span>
                              ) : c.hasSubmitted ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <UserCheck className="h-3 w-3 text-emerald-600" />
                                  Sudah Presensi ({c.submittedCount}/{c.studentsCount})
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                                  <AlertTriangle className="h-3 w-3 text-rose-600" />
                                  Belum Presensi
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-3.5 text-slate-500">
                              {c.hasSubmitted && c.updatedAt ? (
                                <div className="flex flex-col text-[10px]">
                                  <span className="font-bold text-slate-700">
                                    {new Date(c.updatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                  <span className="text-slate-400">Oleh: {c.updatedBy || 'Sistem'}</span>
                                </div>
                              ) : (
                                <span className="text-[11px] italic text-slate-400 font-medium">
                                  {c.studentsCount === 0 ? '-' : 'Menunggu pengisian dari guru...'}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              {c.studentsCount > 0 && !c.hasSubmitted && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (sendingReminderClassId) return;
                                    setSendingReminderClassId(c.id);
                                    
                                    // Send POST request to create log
                                    const teacherName = c.teacher ? c.teacher.name : 'Guru Kelas';
                                    const actionText = `Mengirimkan notifikasi pengingat presensi otomatis kepada ${teacherName} untuk ${c.name} pada tanggal ${selectedMonitoringDate}`;
                                    
                                    try {
                                      const res = await fetch('/api/logs', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                          username: user.username,
                                          role: user.role,
                                          action: actionText
                                        })
                                      });
                                      
                                      if (res.ok) {
                                        // Refresh the logs immediately
                                        fetchLogs();
                                      }
                                    } catch (err) {
                                      console.error('Failed to create reminder log', err);
                                    }

                                    setTimeout(() => {
                                      setSendingReminderClassId(null);
                                      setReminderSuccessMsg(`Pengingat presensi berhasil dikirim kepada ${teacherName} (${c.name})!`);
                                      setTimeout(() => setReminderSuccessMsg(null), 5000);
                                    }, 800);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider cursor-pointer shadow-xs transition-all"
                                >
                                  {sendingReminderClassId === c.id ? (
                                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                  ) : (
                                    <Bell className="h-3 w-3" />
                                  )}
                                  <span>Kirim Pengingat</span>
                                </button>
                              )}
                              {c.hasSubmitted && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                                  <Check className="h-3.5 w-3.5" />
                                  Selesai
                                </span>
                              )}
                              {c.studentsCount === 0 && (
                                <span className="text-slate-400 text-[11px] italic font-medium">N/A</span>
                              )}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          TAB 2: KELOLA DATA SEKOLAH (SUB-TABS)
          ======================================================= */}
      {activeTab === 'kelola_data' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sub Navigation */}
          <div className="space-y-2 bg-white p-4 border border-slate-150 rounded-2xl shadow-sm h-fit">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-3 mb-3">Kategori Data</h3>
            <button
              onClick={() => setSubTab('siswa')}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-all ${
                subTab === 'siswa' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>Data Siswa ({students.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setSubTab('kelas')}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-all ${
                subTab === 'kelas' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>Data Kelas ({classes.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setSubTab('pengguna')}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-all ${
                subTab === 'pengguna' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>Data Akun Pengguna ({usersList.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* CRUD Main panels */}
          <div className="lg:col-span-3 space-y-6">
            
            {/* Feedback Alerts */}
            {successMsg && (
              <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-xl flex justify-between items-center shadow-sm">
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600" />
                  <p className="text-xs font-bold text-emerald-800">{successMsg}</p>
                </div>
                <button onClick={() => setSuccessMsg(null)} className="text-emerald-500"><X className="h-4 w-4" /></button>
              </div>
            )}

            {errorMsg && (
              <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl flex justify-between items-center shadow-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <p className="text-xs font-bold text-rose-800">{errorMsg}</p>
                </div>
                <button onClick={() => setErrorMsg(null)} className="text-rose-500"><X className="h-4 w-4" /></button>
              </div>
            )}

            {/* ====================================
                SUB-TAB: DATA SISWA
                ==================================== */}
            {subTab === 'siswa' && (
              <div className="space-y-6">
                {/* Form Add Student */}
                <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm space-y-4">
                  
                  {/* Tab Selector & Headers */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
                        <UserPlus className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold font-display text-slate-900">Registrasi Data Siswa</h3>
                        <p className="text-[10px] text-slate-400 font-semibold uppercase">Pendaftaran Satuan atau Impor Kolektif Cepat</p>
                      </div>
                    </div>
                    
                    <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-150 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setStudentRegMode('satuan');
                          setErrorMsg(null);
                        }}
                        className={`px-3 py-1.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                          studentRegMode === 'satuan' 
                            ? 'bg-white text-slate-900 shadow-xs' 
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>Registrasi Satuan</span>
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => {
                          setStudentRegMode('kolektif');
                          setErrorMsg(null);
                        }}
                        className={`px-3 py-1.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                          studentRegMode === 'kolektif' 
                            ? 'bg-white text-slate-900 shadow-xs' 
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Sparkles className="h-3 w-3 text-amber-500" />
                        <span>Impor Kolektif (Excel/CSV)</span>
                      </button>
                    </div>
                  </div>

                  {studentRegMode === 'satuan' ? (
                    /* Existing Form: Registrasi Satuan */
                    <form onSubmit={handleAddStudent} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nomor Induk Siswa (NIS)</label>
                        <input
                          type="text"
                          required
                          placeholder="Contoh: 20260108"
                          value={newStudentNis}
                          onChange={(e) => setNewStudentNis(e.target.value)}
                          className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-950 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nama Lengkap</label>
                        <input
                          type="text"
                          required
                          placeholder="Nama siswa..."
                          value={newStudentName}
                          onChange={(e) => setNewStudentName(e.target.value)}
                          className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-950 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Jenis Kelamin / Kelas</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            value={newStudentGender}
                            onChange={(e) => setNewStudentGender(e.target.value as 'L' | 'P')}
                            className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-2 py-2 focus:outline-none text-slate-950 font-semibold"
                          >
                            <option value="L">Laki (L)</option>
                            <option value="P">Peremp (P)</option>
                          </select>
                          <select
                            value={newStudentClassId}
                            onChange={(e) => setNewStudentClassId(e.target.value)}
                            className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-2 py-2 focus:outline-none text-slate-950 font-semibold"
                          >
                            {classes.map(c => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <button
                          type="submit"
                          className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2 px-4 rounded-lg w-full flex items-center justify-center gap-1.5 min-h-[38px] cursor-pointer shadow-sm"
                        >
                          <Plus className="h-4 w-4" />
                          Daftarkan
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* Impor Kolektif (Excel, Copy-Paste, CSV, TSV) */
                    <div className="space-y-4 animate-fade-in">
                      
                      {/* Panduan Penggunaan & Form Settings */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        
                        {/* Info / Panduan Format Kolom */}
                        <div className="md:col-span-2 bg-slate-50 p-4 border border-slate-150 rounded-xl space-y-2 text-xs text-slate-600">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <HelpCircle className="h-4 w-4 text-emerald-600" />
                            <span>Panduan Format Data Kolektif</span>
                          </div>
                          <p className="leading-relaxed text-[11px]">
                            Pisahkan setiap siswa ke dalam baris baru. Setiap baris wajib memiliki format berurutan sebagai berikut:
                          </p>
                          <div className="bg-white px-3 py-2 border border-slate-200 rounded-lg font-mono text-[10px] text-slate-850 font-bold tracking-tight">
                            NIS [Tab/Koma/TitikKoma] NamaSiswa [Tab/Koma/TitikKoma] JK(L/P) [Tab/Koma/TitikKoma] NamaKelas(Opsional)
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-500">
                            <span>💡 JK: <strong className="text-slate-700">L</strong> (Laki-laki) atau <strong className="text-slate-700">P</strong> (Perempuan)</span>
                            <span>💡 Contoh Kelas: <strong className="text-slate-700">X-MIPA 1</strong> atau <strong className="text-slate-700">cls-1</strong></span>
                          </div>
                        </div>

                        {/* Default Class Fallback Selection */}
                        <div className="bg-slate-50 p-4 border border-slate-150 rounded-xl space-y-2 flex flex-col justify-between">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-450 uppercase mb-1">Kelas Default (Fallback)</label>
                            <p className="text-[10px] text-slate-500 mb-2 leading-tight">Digunakan jika nama kelas di teks kosong atau tidak dikenali oleh sistem.</p>
                            <select
                              value={bulkClassIdDefault}
                              onChange={(e) => {
                                setBulkClassIdDefault(e.target.value);
                                if (bulkText) handleParseBulkText(bulkText);
                              }}
                              className="bg-white border border-slate-200 text-xs rounded-lg px-2 py-2 w-full focus:outline-none text-slate-950 font-bold"
                            >
                              {classes.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </div>
                          
                          {/* Demo Format Copier */}
                          <button
                            type="button"
                            onClick={() => {
                              const sampleText = `20260151\tAhmad Firdaus\tL\tX-MIPA 1\n20260152\tSiti Wardah\tP\tX-MIPA 1\n20260153\tKurnia Pratama\tL\t`;
                              handleParseBulkText(sampleText);
                            }}
                            className="text-left text-[10px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer hover:underline mt-2"
                          >
                            <Clipboard className="h-3.5 w-3.5" />
                            Masukkan Contoh Format Data
                          </button>
                        </div>
                      </div>

                      {/* Input Actions Area (Upload + Textarea) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        
                        {/* Drag & Drop Upload File */}
                        <div className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-xl p-5 transition-all text-center relative cursor-pointer group bg-slate-50/50 hover:bg-white flex flex-col items-center justify-center min-h-[140px]">
                          <input
                            type="file"
                            accept=".csv,.txt,.tsv"
                            onChange={handleFileUpload}
                            className="absolute inset-0 opacity-0 cursor-pointer z-10"
                          />
                          <div className="p-3 bg-white text-slate-500 group-hover:text-emerald-600 rounded-2xl shadow-xs border border-slate-150 transition-colors mb-2">
                            <Upload className="h-6 w-6" />
                          </div>
                          <p className="text-xs font-bold text-slate-800">Unggah File (.csv, .txt, .tsv)</p>
                          <p className="text-[10px] text-slate-400 mt-1">Pilih file excel tersimpan atau seret berkas langsung ke sini</p>
                        </div>

                        {/* Copy-Paste Text Area */}
                        <div className="flex flex-col">
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 flex items-center gap-1">
                            <Clipboard className="h-3.5 w-3.5" />
                            Atau Tempelkan Teks Hasil Copy dari Excel / Spreadsheet
                          </label>
                          <textarea
                            rows={5}
                            placeholder="Contoh salinan Excel:&#10;20260108	Ahmad Firdaus	L	X-MIPA 1&#10;20260109	Bunga Lestari	P"
                            value={bulkText}
                            onChange={(e) => handleParseBulkText(e.target.value)}
                            className="w-full flex-1 bg-slate-50 border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono text-slate-900 placeholder:text-slate-400 leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* Live Parser Preview Table */}
                      {parsedBulkStudents.length > 0 && (
                        <div className="bg-slate-50 p-4 border border-slate-150 rounded-xl space-y-3">
                          <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                              Pratinjau Hasil Parsing ({parsedBulkStudents.length} baris terdeteksi)
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 font-bold rounded-full ${
                              parsedBulkStudents.every(s => s.status === 'valid') 
                                ? 'bg-emerald-100 text-emerald-800' 
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {parsedBulkStudents.every(s => s.status === 'valid') ? 'Semua Baris Valid' : 'Butuh Perbaikan'}
                            </span>
                          </div>

                          <div className="overflow-x-auto max-h-56 border border-slate-200 rounded-lg bg-white shadow-xs">
                            <table className="min-w-full divide-y divide-slate-100 text-xs font-medium">
                              <thead className="bg-slate-50 font-bold text-slate-400 sticky top-0 uppercase text-[9px] tracking-wider">
                                <tr>
                                  <th className="px-4 py-2 text-left">No</th>
                                  <th className="px-4 py-2 text-left">NIS</th>
                                  <th className="px-4 py-2 text-left">Nama Siswa</th>
                                  <th className="px-4 py-2 text-center">JK</th>
                                  <th className="px-4 py-2 text-left">Rujukan Kelas</th>
                                  <th className="px-4 py-2 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {parsedBulkStudents.map((s, idx) => (
                                  <tr key={idx} className={`hover:bg-slate-50/50 ${s.status === 'invalid' ? 'bg-rose-50/30' : ''}`}>
                                    <td className="px-4 py-2 text-slate-400 font-semibold">{idx + 1}</td>
                                    <td className="px-4 py-2 font-mono font-bold text-slate-700">{s.nis || <span className="text-rose-500 italic">kosong</span>}</td>
                                    <td className="px-4 py-2 font-bold text-slate-900">{s.name || <span className="text-rose-500 italic">kosong</span>}</td>
                                    <td className="px-4 py-2 text-center">
                                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                        s.gender === 'L' ? 'bg-indigo-50 text-indigo-700' : 'bg-pink-50 text-pink-700'
                                      }`}>{s.gender}</span>
                                    </td>
                                    <td className="px-4 py-2 text-slate-600 font-bold">{s.className}</td>
                                    <td className="px-4 py-2 text-right">
                                      {s.status === 'valid' ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                          <Check className="h-3 w-3" /> Valid
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full" title={s.error}>
                                          ⚠️ {s.error}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setBulkText('');
                                setParsedBulkStudents([]);
                              }}
                              className="px-3 py-1.5 border border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Reset
                            </button>
                            
                            <button
                              type="button"
                              onClick={handleExecuteBulkImport}
                              disabled={bulkImporting || parsedBulkStudents.some(s => s.status === 'invalid')}
                              className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all ${
                                parsedBulkStudents.some(s => s.status === 'invalid')
                                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold'
                              }`}
                            >
                              {bulkImporting ? (
                                <>
                                  <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                  Mengimpor...
                                </>
                              ) : (
                                <>
                                  <Check className="h-4 w-4" />
                                  Impor {parsedBulkStudents.length} Siswa Sekarang
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Students List */}
                <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden">
                  {/* Search and Filter Bar */}
                  <div className="p-4 bg-slate-50/55 border-b border-slate-150 flex flex-col md:flex-row gap-3 items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">Pencarian & Filter</span>
                      <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                        {filteredStudents.length} dari {students.length} Siswa
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto items-center">
                      <div className="relative w-full sm:w-64">
                        <input
                          type="text"
                          placeholder="Cari NIS atau Nama Siswa..."
                          value={searchSiswa}
                          onChange={(e) => setSearchSiswa(e.target.value)}
                          className="bg-white border border-slate-200 text-xs rounded-lg pl-8 pr-3 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 placeholder:text-slate-400 font-semibold"
                        />
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      </div>
                      <select
                        value={filterClassSiswa}
                        onChange={(e) => setFilterClassSiswa(e.target.value)}
                        className="bg-white border border-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none text-slate-850 font-semibold w-full sm:w-auto"
                      >
                        <option value="">Semua Kelas</option>
                        {classes.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      {(searchSiswa || filterClassSiswa) && (
                        <button
                          onClick={() => {
                            setSearchSiswa('');
                            setFilterClassSiswa('');
                          }}
                          className="text-[10px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2 py-1.5 hover:bg-rose-50 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <X className="h-3 w-3" /> Bersihkan
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-100">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase w-16">No</th>
                          <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase w-28">NIS</th>
                          <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Nama Siswa</th>
                          <th className="px-6 py-3 text-center text-xs font-bold text-slate-400 uppercase w-24">JK</th>
                          <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase w-36">Kelas</th>
                          <th className="px-6 py-3 text-right text-xs font-bold text-slate-400 uppercase w-32">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-100">
                        {filteredStudents.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center py-8 text-slate-400 italic font-medium">
                              Tidak ada data siswa yang cocok dengan pencarian / filter Anda.
                            </td>
                          </tr>
                        ) : (
                          filteredStudents.map((student, idx) => {
                            const isEditing = editingStudentId === student.id;
                            const className = classes.find(c => c.id === (isEditing ? editingStudent.classId : student.classId))?.name || 'Error';
                            
                            return (
                              <tr key={student.id} className="hover:bg-slate-50/20 text-xs">
                                <td className="px-6 py-3 text-slate-500 font-semibold">{idx + 1}</td>
                              <td className="px-6 py-3 font-mono font-bold text-slate-700">{student.nis}</td>
                              <td className="px-6 py-3">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editingStudent.name || ''}
                                    onChange={(e) => setEditingStudent(prev => ({ ...prev, name: e.target.value }))}
                                    className="border border-slate-200 px-2 py-1 rounded w-full bg-slate-50"
                                  />
                                ) : (
                                  <span className="font-extrabold text-slate-900">{student.name}</span>
                                )}
                              </td>
                              <td className="px-6 py-3 text-center">
                                {isEditing ? (
                                  <select
                                    value={editingStudent.gender}
                                    onChange={(e) => setEditingStudent(prev => ({ ...prev, gender: e.target.value as 'L' | 'P' }))}
                                    className="border border-slate-200 p-1 rounded bg-slate-50"
                                  >
                                    <option value="L">L</option>
                                    <option value="P">P</option>
                                  </select>
                                ) : (
                                  <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                                    student.gender === 'L' ? 'bg-indigo-55 text-indigo-700' : 'bg-pink-55 text-pink-700'
                                  }`}>{student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</span>
                                )}
                              </td>
                              <td className="px-6 py-3">
                                {isEditing ? (
                                  <select
                                    value={editingStudent.classId}
                                    onChange={(e) => setEditingStudent(prev => ({ ...prev, classId: e.target.value }))}
                                    className="border border-slate-200 p-1 rounded bg-slate-50 text-xs"
                                  >
                                    {classes.map(c => (
                                      <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="font-bold text-slate-700">{className}</span>
                                )}
                              </td>
                              <td className="px-6 py-3 text-right whitespace-nowrap">
                                {isEditing ? (
                                  <div className="flex gap-1.5 justify-end">
                                    <button
                                      onClick={() => handleUpdateStudent(student.id)}
                                      className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                    >
                                      <Check className="h-4 w-4" />
                                    </button>
                                    <button
                                      onClick={() => { setEditingStudentId(null); setEditingStudent({}); }}
                                      className="p-1 text-slate-400 hover:bg-slate-50 rounded"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex gap-1.5 justify-end">
                                    <button
                                      onClick={() => {
                                        setEditingStudentId(student.id);
                                        setEditingStudent({ name: student.name, gender: student.gender, classId: student.classId });
                                      }}
                                      className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
                                      title="Edit Siswa"
                                    >
                                      <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteStudent(student.id)}
                                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                      title="Hapus Siswa"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        }))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ====================================
                SUB-TAB: DATA KELAS
                ==================================== */}
            {subTab === 'kelas' && (
              <div className="space-y-6">
                {/* Add Class Form */}
                <div className="bg-white p-5 border border-slate-150 rounded-2xl shadow-sm">
                  <h3 className="text-sm font-bold font-display text-slate-900 mb-4 flex items-center gap-2">
                    <School className="h-4 w-4 text-indigo-600" />
                    Tambah Rombongan Belajar (Rombel) Baru
                  </h3>
                  <form onSubmit={handleAddClass} className="flex gap-3 items-end">
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nama Rombel / Kelas</label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Kelas 1A"
                        value={newClassName}
                        onChange={(e) => setNewClassName(e.target.value)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-950 font-bold"
                      />
                    </div>
                    <button
                      type="submit"
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2 px-5 rounded-lg min-h-[38px] flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                    >
                      <Plus className="h-4 w-4" /> Tambah
                    </button>
                  </form>
                </div>

                {/* Classes Table */}
                <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden">
                  {/* Search Bar */}
                  <div className="p-4 bg-slate-50/55 border-b border-slate-150 flex flex-col sm:flex-row gap-3 items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">Pencarian</span>
                      <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                        {filteredClasses.length} dari {classes.length} Kelas
                      </span>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto items-center">
                      <div className="relative w-full sm:w-64">
                        <input
                          type="text"
                          placeholder="Cari Nama Kelas..."
                          value={searchKelas}
                          onChange={(e) => setSearchKelas(e.target.value)}
                          className="bg-white border border-slate-200 text-xs rounded-lg pl-8 pr-3 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 placeholder:text-slate-400 font-semibold"
                        />
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      </div>
                      {searchKelas && (
                        <button
                          onClick={() => setSearchKelas('')}
                          className="text-[10px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2 py-1.5 hover:bg-rose-50 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <X className="h-3 w-3" /> Bersihkan
                        </button>
                      )}
                    </div>
                  </div>

                  <table className="min-w-full divide-y divide-slate-100">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase w-16">No</th>
                        <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Nama Kelas</th>
                        <th className="px-6 py-3 text-right text-xs font-bold text-slate-400 uppercase w-32">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-100 text-xs">
                      {filteredClasses.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center py-8 text-slate-400 italic font-medium">
                            Tidak ada data kelas yang cocok dengan pencarian Anda.
                          </td>
                        </tr>
                      ) : (
                        filteredClasses.map((c, idx) => {
                          const isEditing = editingClassId === c.id;
                          return (
                          <tr key={c.id} className="hover:bg-slate-50/20">
                            <td className="px-6 py-3 text-slate-500 font-semibold">{idx + 1}</td>
                            <td className="px-6 py-3">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editingClassName}
                                  onChange={(e) => setEditingClassName(e.target.value)}
                                  className="border border-slate-200 px-2 py-1 rounded w-full bg-slate-50 font-bold"
                                />
                              ) : (
                                <span className="font-extrabold text-slate-900">{c.name}</span>
                              )}
                            </td>
                            <td className="px-6 py-3 text-right">
                              {isEditing ? (
                                <div className="flex gap-1.5 justify-end">
                                  <button
                                    onClick={() => handleUpdateClass(c.id)}
                                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => { setEditingClassId(null); setEditingClassName(''); }}
                                    className="p-1 text-slate-400 hover:bg-slate-50 rounded"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex gap-1.5 justify-end">
                                  <button
                                    onClick={() => { setEditingClassId(c.id); setEditingClassName(c.name); }}
                                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteClass(c.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      }))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ====================================
                SUB-TAB: DATA USER/PENGGUNA
                ==================================== */}
            {subTab === 'pengguna' && (
              <div className="space-y-6">
                {/* Form Add User */}
                <div className="bg-white p-5 border border-slate-150 rounded-2xl shadow-sm">
                  <h3 className="text-sm font-bold font-display text-slate-900 mb-4 flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-violet-600" />
                    Registrasi Akun Guru / Admin Baru
                  </h3>
                  <form onSubmit={handleAddUserAccount} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Username Login</label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: guru_budi"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-950 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nama Pemilik Akun</label>
                      <input
                        type="text"
                        required
                        placeholder="Nama dan gelar..."
                        value={newUserNameDisplay}
                        onChange={(e) => setNewUserNameDisplay(e.target.value)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-950 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Peran Akses (Role)</label>
                      <select
                        value={newUserRole}
                        onChange={(e) => setNewUserRole(e.target.value as 'admin' | 'guru')}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none text-slate-950 font-bold"
                      >
                        <option value="guru">Guru Kelas</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Tugas Kelas</label>
                      <select
                        value={newUserClassId}
                        onChange={(e) => setNewUserClassId(e.target.value)}
                        disabled={newUserRole !== 'guru'}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none text-slate-950 font-bold disabled:opacity-40"
                      >
                        <option value="">Semua Kelas</option>
                        {classes.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sandi / Password</label>
                      <input
                        type="password"
                        placeholder="Default sesuai Role"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-950 font-bold"
                      />
                    </div>
                    <div>
                      <button
                        type="submit"
                        className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2 px-4 rounded-lg w-full flex items-center justify-center gap-1.5 min-h-[38px] cursor-pointer shadow-sm"
                      >
                        <Plus className="h-4 w-4" /> Daftarkan Akun
                      </button>
                    </div>
                  </form>
                </div>

                {/* Users List Table */}
                <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden">
                  {/* Search and Filter Bar */}
                  <div className="p-4 bg-slate-50/55 border-b border-slate-150 flex flex-col md:flex-row gap-3 items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">Pencarian & Filter</span>
                      <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                        {filteredUsers.length} dari {usersList.length} Akun
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto items-center">
                      <div className="relative w-full sm:w-64">
                        <input
                          type="text"
                          placeholder="Cari Username atau Nama..."
                          value={searchPengguna}
                          onChange={(e) => setSearchPengguna(e.target.value)}
                          className="bg-white border border-slate-200 text-xs rounded-lg pl-8 pr-3 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 placeholder:text-slate-400 font-semibold"
                        />
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      </div>
                      <select
                        value={filterRolePengguna}
                        onChange={(e) => setFilterRolePengguna(e.target.value)}
                        className="bg-white border border-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none text-slate-850 font-semibold w-full sm:w-auto"
                      >
                        <option value="">Semua Peran (Role)</option>
                        <option value="admin">ADMIN</option>
                        <option value="guru">GURU</option>
                      </select>
                      {(searchPengguna || filterRolePengguna) && (
                        <button
                          onClick={() => {
                            setSearchPengguna('');
                            setFilterRolePengguna('');
                          }}
                          className="text-[10px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2 py-1.5 hover:bg-rose-50 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <X className="h-3 w-3" /> Bersihkan
                        </button>
                      )}
                    </div>
                  </div>

                  <table className="min-w-full divide-y divide-slate-100 text-xs">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase w-16">No</th>
                        <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Username</th>
                        <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Nama Pengguna</th>
                        <th className="px-6 py-3 text-center text-xs font-bold text-slate-400 uppercase w-32">Role</th>
                        <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Tugas Kelas</th>
                        <th className="px-6 py-3 text-right text-xs font-bold text-slate-400 uppercase w-32">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-100">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8 text-slate-400 italic font-medium">
                            Tidak ada data akun pengguna yang cocok dengan pencarian / filter Anda.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u, idx) => {
                        const isEditing = editingUserId === u.id;
                        if (isEditing) {
                          return (
                            <tr key={u.id} className="bg-amber-50/40">
                              <td className="px-6 py-4 text-slate-500 font-semibold">{idx + 1}</td>
                              <td className="px-6 py-4">
                                <input
                                  type="text"
                                  required
                                  value={editUsername}
                                  onChange={(e) => setEditUsername(e.target.value)}
                                  className="bg-white border border-slate-200 text-xs rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono font-bold text-slate-850"
                                />
                              </td>
                              <td className="px-6 py-4">
                                <input
                                  type="text"
                                  required
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="bg-white border border-slate-200 text-xs rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold text-slate-900"
                                />
                                <div className="mt-1">
                                  <input
                                    type="password"
                                    placeholder="Ganti sandi (opsional)"
                                    value={editPassword}
                                    onChange={(e) => setEditPassword(e.target.value)}
                                    className="bg-white border border-slate-200 text-[10px] rounded px-1.5 py-0.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 font-normal text-slate-800"
                                  />
                                </div>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <select
                                  value={editRole}
                                  onChange={(e) => {
                                    const role = e.target.value as 'admin' | 'guru';
                                    setEditRole(role);
                                    if (role === 'admin') setEditClassId('');
                                  }}
                                  className="bg-white border border-slate-200 text-xs rounded-lg px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold text-slate-800"
                                >
                                  <option value="guru">GURU</option>
                                  <option value="admin">ADMIN</option>
                                </select>
                              </td>
                              <td className="px-6 py-4">
                                {editRole === 'admin' ? (
                                  <span className="text-slate-400 italic">Semua Kelas (Full)</span>
                                ) : (
                                  <select
                                    value={editClassId}
                                    onChange={(e) => setEditClassId(e.target.value)}
                                    className="bg-white border border-slate-200 text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold text-slate-800"
                                  >
                                    <option value="">Semua Kelas</option>
                                    {classes.map(c => (
                                      <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                  </select>
                                )}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <div className="flex gap-1.5 justify-end">
                                  <button
                                    onClick={handleSaveEditUser}
                                    className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer"
                                    title="Simpan Perubahan"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={cancelEditUser}
                                    className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
                                    title="Batal"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={u.id} className="hover:bg-slate-50/20">
                            <td className="px-6 py-3 text-slate-500 font-semibold">{idx + 1}</td>
                            <td className="px-6 py-3 font-mono font-bold text-slate-800">@{u.username}</td>
                            <td className="px-6 py-3 font-extrabold text-slate-900">{u.name}</td>
                            <td className="px-6 py-3 text-center">
                              <span className={`inline-block px-2.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${
                                u.role === 'admin' ? 'bg-violet-100 text-violet-800' : 'bg-emerald-100 text-emerald-800'
                              }`}>{u.role}</span>
                            </td>
                            <td className="px-6 py-3">
                              {u.role === 'admin' ? (
                                <span className="text-slate-400 italic">Semua Kelas (Full)</span>
                              ) : (
                                <select
                                  value={u.classId || ''}
                                  onChange={(e) => handleUserClassChange(u.id, e.target.value)}
                                  className="bg-slate-50 border border-slate-200 text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold text-slate-800"
                                >
                                  <option value="">Semua Kelas</option>
                                  {classes.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                  ))}
                                </select>
                              )}
                            </td>
                            <td className="px-6 py-3 text-right">
                              <div className="flex gap-1.5 justify-end">
                                <button
                                  onClick={() => startEditUser(u)}
                                  className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer"
                                  title="Edit Akun"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteUserAccount(u.id)}
                                  disabled={u.username === 'admin'}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-30 cursor-pointer"
                                  title={u.username === 'admin' ? 'Akun utama tidak dapat dihapus' : 'Hapus Akun'}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          TAB 3: PENGATURAN SEKOLAH (MAIN SETTINGS)
          ======================================================= */}
      {activeTab === 'pengaturan_sekolah' && (
        <div className="bg-white border border-slate-150 rounded-2xl shadow-sm overflow-hidden font-sans">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold font-display text-slate-900 flex items-center gap-2">
              <Settings className="h-5 w-5 text-emerald-600" />
              Dashboard Pengaturan Utama
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit profil Kepala Sekolah, Nama Guru Utama, Admin, serta informasi dasar surat pertanggungjawaban kehadiran kelas.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="p-6 space-y-6">
            
            {settingsSuccess && (
              <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-xl flex items-center gap-2">
                <Check className="h-5 w-5 text-emerald-600" />
                <p className="text-xs font-bold text-emerald-800">
                  Data pengaturan sekolah berhasil diperbarui secara menyeluruh!
                </p>
              </div>
            )}

            {settingsError && (
              <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-600" />
                <p className="text-xs font-bold text-rose-800">{settingsError}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Left Column: School Profile */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-50 pb-2">Informasi Sekolah</h3>
                
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Instansi / Sekolah</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.namaSekolah}
                    onChange={(e) => setSettingsForm(prev => ({ ...prev, namaSekolah: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Lengkap Instansi</label>
                  <textarea
                    required
                    rows={2}
                    value={settingsForm.alamatSekolah}
                    onChange={(e) => setSettingsForm(prev => ({ ...prev, alamatSekolah: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tahun Ajaran</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: 2026/2027"
                      value={settingsForm.tahunAjaran}
                      onChange={(e) => setSettingsForm(prev => ({ ...prev, tahunAjaran: e.target.value }))}
                      className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none text-slate-900 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Semester</label>
                    <select
                      value={settingsForm.semester}
                      onChange={(e) => setSettingsForm(prev => ({ ...prev, semester: e.target.value }))}
                      className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none text-slate-900 font-semibold"
                    >
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Column: Roles Names */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-50 pb-2">Pejabat & Nama Role</h3>
                
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Kepala Sekolah (Validator Laporan)</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.kepalaSekolah}
                    onChange={(e) => setSettingsForm(prev => ({ ...prev, kepalaSekolah: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">NIP Kepala Sekolah</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.nipKepalaSekolah}
                    onChange={(e) => setSettingsForm(prev => ({ ...prev, nipKepalaSekolah: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Guru Kelas Utama</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.namaGuru}
                      onChange={(e) => setSettingsForm(prev => ({ ...prev, namaGuru: e.target.value }))}
                      className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none text-slate-900 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Admin Utama</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.namaAdmin}
                      onChange={(e) => setSettingsForm(prev => ({ ...prev, namaAdmin: e.target.value }))}
                      className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-4 py-2.5 w-full focus:outline-none text-slate-900 font-semibold"
                    />
                  </div>
                </div>
              </div>

            </div>

            <div className="border-t border-slate-100 pt-5 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs py-3 px-8 rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-md shadow-slate-200"
              >
                {savingSettings ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" /> Simpan Perubahan Pengaturan
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =======================================================
          TAB 4: SKEMA MYSQL & API SYNC (INTEGRATIONS & DEV FUTURE)
          ======================================================= */}
      {activeTab === 'db_api_sync' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Relational MySQL Database Scheme Schema Download */}
          <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
                  <Database className="h-5 w-5 text-indigo-600" />
                  Skema Relasional MySQL
                </h2>
                <p className="text-[10px] text-slate-400 mt-0.5">Didesain dengan standarisasi foreign key & optimal indeks.</p>
              </div>
              
              <div className="flex gap-1.5">
                <button
                  onClick={handleCopySql}
                  className="p-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 rounded-lg flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {sqlCopied ? 'Tersalin' : 'Salin SQL'}
                </button>
                <a
                  href="/api/db/schema"
                  download="school_attendance_db.sql"
                  className="p-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh .SQL
                </a>
              </div>
            </div>

            {/* SQL Terminal Viewer */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-slate-300 font-mono text-[9px] h-[340px] overflow-y-auto relative shadow-inner">
              <span className="absolute top-2 right-2 text-[8px] bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800 font-bold tracking-wider text-slate-500 uppercase">
                MYSQL Engine: InnoDB
              </span>
              <pre className="whitespace-pre">{rawSqlSchema}</pre>
            </div>
          </div>

          {/* Third-Party API Sync Sandbox & Roadmap */}
          <div className="space-y-6">
            
            {/* Third-Party Integration Sandbox */}
            <div className="bg-white p-6 border border-slate-150 rounded-2xl shadow-sm space-y-4">
              <div>
                <h2 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
                  <CloudLightning className="h-5 w-5 text-amber-500" />
                  Sandbox Sinkronisasi API Pihak Ketiga
                </h2>
                <p className="text-[10px] text-slate-400 mt-0.5">Simulasi integrasi data Dapodik Kemdikbud atau server eksternal.</p>
              </div>

              {syncSuccess && (
                <div className="bg-emerald-50 border-l-4 border-emerald-500 p-3 rounded-lg text-[11px] font-bold text-emerald-800 flex items-center gap-2">
                  <Check className="h-4 w-4" /> Sinkronisasi data sukses diunggah ke server target!
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Target API URL Endpoint</label>
                  <input
                    type="text"
                    value={syncUrl}
                    onChange={(e) => setSyncUrl(e.target.value)}
                    className="bg-slate-50 border border-slate-200 text-[10px] font-mono rounded-lg px-3 py-2 w-full focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Bearer Auth Token</label>
                  <input
                    type="password"
                    value={syncToken}
                    onChange={(e) => setSyncToken(e.target.value)}
                    className="bg-slate-50 border border-slate-200 text-[10px] font-mono rounded-lg px-3 py-2 w-full focus:outline-none"
                  />
                </div>
              </div>

              <button
                onClick={handleRunSync}
                disabled={syncing}
                className="w-full bg-slate-900 hover:bg-slate-850 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {syncing ? (
                  <>
                    <RefreshCw className="animate-spin h-4 w-4 text-emerald-400" />
                    Menghubungi Server Target & Mengunggah...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 text-emerald-400" />
                    Sinkronisasikan Sekarang (Simulasi API)
                  </>
                )}
              </button>

              {/* Log Stream Sandbox Terminal */}
              {syncConfig && (
                <div className="space-y-1">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Sync Output Terminal Log:</span>
                  <div className="bg-slate-950 text-emerald-400 p-3 rounded-lg font-mono text-[9px] h-[120px] overflow-y-auto border border-slate-800 space-y-1 shadow-inner">
                    <p className="text-[8px] text-slate-500 font-bold border-b border-slate-900 pb-1 flex justify-between">
                      <span>STATUS ENGINE: {syncConfig.status.toUpperCase()}</span>
                      <span>LAST SYNC: {syncConfig.lastSync ? new Date(syncConfig.lastSync).toLocaleTimeString('id-ID') : 'NEVER'}</span>
                    </p>
                    {syncConfig.logs.map((log, lIdx) => (
                      <p key={lIdx}>{log}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Future Development Roadmap */}
            <div className="bg-slate-950 text-white p-6 rounded-2xl shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Peta Rencana Pengembangan (Roadmap)</h3>
                <p className="text-[10px] text-slate-300 mt-1">Sistem ini siap diintegrasikan lebih lanjut melalui fitur-fitur masa depan:</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
                <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex gap-2">
                  <Smartphone className="h-5 w-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-white font-bold">Notifikasi WhatsApp</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Kirim notifikasi otomatis ke nomor orang tua wali saat siswa Alpa (A) secara realtime.</span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex gap-2">
                  <Lock className="h-5 w-5 text-violet-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-white font-bold">Kamera AI Biometrik</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Integrasi sensor pemindai wajah di gerbang sekolah untuk otomatis mengisi check-in siswa.</span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex gap-2">
                  <Globe className="h-5 w-5 text-indigo-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-white font-bold">Integrasi Webhook</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Webhook keluar instan sehingga aplikasi sekolah lain mendapat notifikasi trigger setiap presensi disimpan.</span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex gap-2">
                  <Users className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-white font-bold">Portal Orang Tua Wali</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Sub-aplikasi web ringan bagi orang tua untuk mengunggah surat sakit (.pdf/.jpg) secara langsung.</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
