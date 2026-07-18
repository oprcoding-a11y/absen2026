/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { 
  User, 
  Student, 
  Class, 
  Attendance, 
  SchoolSettings, 
  ActivityLog, 
  SyncConfig 
} from '../types';

interface DBState {
  users: User[];
  classes: Class[];
  students: Student[];
  attendance: Attendance[];
  settings: SchoolSettings;
  activityLogs: ActivityLog[];
  syncConfig: SyncConfig;
}

const DB_FILE = path.join(process.cwd(), 'db.json');

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 9);

// Initial Seed Data
const getInitialState = (): DBState => {
  const users: User[] = [
    { id: 'usr-1', username: 'admin', role: 'admin', name: 'Budi Santoso, S.Kom' },
    { id: 'usr-2', username: 'guru', role: 'guru', name: 'Siti Aminah, S.Pd', classId: 'cls-1' }
  ];

  const classes: Class[] = [
    { id: 'cls-1', name: 'Kelas 1A' },
    { id: 'cls-2', name: 'Kelas 1B' },
    { id: 'cls-3', name: 'Kelas 1C' },
    { id: 'cls-4', name: 'Kelas 2A' }
  ];

  const students: Student[] = [];

  const settings: SchoolSettings = {
    kepalaSekolah: 'Drs. H. Mulyono, M.Pd',
    nipKepalaSekolah: '19750812 200003 1 002',
    namaGuru: 'Siti Aminah, S.Pd',
    namaAdmin: 'Budi Santoso, S.Kom',
    namaSekolah: 'SD Negeri Menteng Atas 05',
    alamatSekolah: 'Jl. Merdeka No. 45, Jakarta Pusat, DKI Jakarta',
    tahunAjaran: '2026/2027',
    semester: 'Ganjil'
  };

  const activityLogs: ActivityLog[] = [
    { id: 'log-1', username: 'admin', role: 'admin', action: 'Inisialisasi sistem database kehadiran pertama kali', timestamp: '2026-07-11T08:00:00-07:00' },
    { id: 'log-2', username: 'admin', role: 'admin', action: 'Mengonfigurasi pengaturan sekolah dan kepala sekolah', timestamp: '2026-07-11T09:15:00-07:00' },
    { id: 'log-3', username: 'guru', role: 'guru', action: 'Melakukan login dan verifikasi akun guru', timestamp: '2026-07-12T07:45:00-07:00' }
  ];

  const syncConfig: SyncConfig = {
    apiUrl: 'https://api.kemdikbud.go.id/dapodik/sync/v2',
    apiToken: 'dapodik_sync_token_secure_xyz789',
    status: 'idle',
    logs: [
      'Sistem sinkronisasi siap digunakan.',
      'Menunggu instruksi sinkronisasi manual atau terjadwal.'
    ]
  };

  // Pre-generate historical attendance for last 5 days (excluding today which is 2026-07-15)
  // Let's generate for 2026-07-10, 2026-07-11, 2026-07-12, 2026-07-13, 2026-07-14
  const attendance: Attendance[] = [];
  const dates = ['2026-07-10', '2026-07-11', '2026-07-12', '2026-07-13', '2026-07-14'];
  
  dates.forEach((date, index) => {
    // For each date, let's log attendance for some classes
    // Index 10-A (cls-1) and 10-B (cls-2) and 11-A (cls-3)
    // Randomize slightly but keep it high attendance (~90% present)
    students.forEach((student) => {
      // Don't log attendance for everyone on all days to simulate real usage
      // Let's log for cls-1 and cls-3 on all days, cls-2 on even indexes, cls-4 on odd indexes
      if (student.classId === 'cls-1' || student.classId === 'cls-3' || 
          (student.classId === 'cls-2' && index % 2 === 0) ||
          (student.classId === 'cls-4' && index % 2 === 1)) {
        
        let status: 'H' | 'S' | 'I' | 'A' = 'H';
        let notes = '';
        const rand = Math.random();
        
        if (rand > 0.95) {
          status = 'A'; // Alpa
        } else if (rand > 0.91) {
          status = 'S'; // Sakit
          notes = 'Sakit demam / flu';
        } else if (rand > 0.88) {
          status = 'I'; // Izin
          notes = 'Acara keluarga';
        }

        attendance.push({
          id: `att-${generateId()}`,
          studentId: student.id,
          date,
          status,
          notes: notes || undefined,
          updatedAt: `${date}T14:00:00-07:00`,
          updatedBy: 'Siti Aminah, S.Pd'
        });
      }
    });

    activityLogs.push({
      id: `log-${generateId()}`,
      username: 'guru',
      role: 'guru',
      action: `Mengunggah kehadiran otomatis harian untuk tanggal ${date}`,
      timestamp: `${date}T14:05:00-07:00`
    });
  });

  return {
    users,
    classes,
    students,
    attendance,
    settings,
    activityLogs,
    syncConfig
  };
};

export class LocalDB {
  private state: DBState;

  constructor() {
    this.state = this.load();
  }

  private load(): DBState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DBState;
        
        // Filter out default students (id matches std-1, std-2, ..., std-20)
        // because the user requested to empty the default student data.
        const originalCount = parsed.students.length;
        parsed.students = parsed.students.filter(s => !/^std-\d+$/.test(s.id));
        if (parsed.students.length !== originalCount) {
          // Also filter out attendance records corresponding to those default students
          parsed.attendance = parsed.attendance.filter(a => !/^std-\d+$/.test(a.studentId));
          // Save the cleaned state back to db.json
          this.save(parsed);
        }
        return parsed;
      }
    } catch (e) {
      console.error('Failed to load local DB file, initializing seed data instead.', e);
    }
    
    const initial = getInitialState();
    this.save(initial);
    return initial;
  }

  private save(state: DBState = this.state) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
    } catch (e) {
      console.error('Failed to save local DB file.', e);
    }
  }

  // Users Management
  getUsers(): User[] {
    return this.state.users;
  }

  addUser(user: Omit<User, 'id'>): User {
    const newUser: User = {
      ...user,
      id: `usr-${generateId()}`
    };
    this.state.users.push(newUser);
    this.addLog('admin', 'admin', `Menambahkan pengguna baru: ${newUser.name} (${newUser.username})`);
    this.save();
    return newUser;
  }

  updateUser(id: string, updates: Partial<Omit<User, 'id'>>): User {
    const idx = this.state.users.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Pengguna tidak ditemukan');
    this.state.users[idx] = { ...this.state.users[idx], ...updates };
    this.addLog('admin', 'admin', `Memperbarui data pengguna: ${this.state.users[idx].name}`);
    this.save();
    return this.state.users[idx];
  }

  deleteUser(id: string) {
    const user = this.state.users.find(u => u.id === id);
    if (!user) throw new Error('Pengguna tidak ditemukan');
    if (user.username === 'admin') throw new Error('Akun Admin utama tidak dapat dihapus!');
    this.state.users = this.state.users.filter(u => u.id !== id);
    this.addLog('admin', 'admin', `Menghapus pengguna: ${user.name}`);
    this.save();
  }

  // Classes Management
  getClasses(): Class[] {
    return this.state.classes;
  }

  addClass(name: string): Class {
    const newClass: Class = {
      id: `cls-${generateId()}`,
      name
    };
    this.state.classes.push(newClass);
    this.addLog('admin', 'admin', `Menambahkan kelas baru: ${name}`);
    this.save();
    return newClass;
  }

  updateClass(id: string, name: string): Class {
    const idx = this.state.classes.findIndex(c => c.id === id);
    if (idx === -1) throw new Error('Kelas tidak ditemukan');
    const oldName = this.state.classes[idx].name;
    this.state.classes[idx].name = name;
    this.addLog('admin', 'admin', `Mengubah nama kelas dari ${oldName} menjadi ${name}`);
    this.save();
    return this.state.classes[idx];
  }

  deleteClass(id: string) {
    const hasStudents = this.state.students.some(s => s.classId === id);
    if (hasStudents) {
      throw new Error('Kelas tidak dapat dihapus karena masih memiliki siswa terdaftar.');
    }
    this.state.classes = this.state.classes.filter(c => c.id !== id);
    this.save();
  }

  // Students Management
  getStudents(): Student[] {
    return this.state.students;
  }

  addStudent(student: Omit<Student, 'id'>): Student {
    const newStudent: Student = {
      ...student,
      id: `std-${generateId()}`
    };
    this.state.students.push(newStudent);
    this.addLog('admin', 'admin', `Menambahkan siswa baru: ${newStudent.name} (NIS: ${newStudent.nis})`);
    this.save();
    return newStudent;
  }

  addStudentsBulk(students: Omit<Student, 'id'>[]): { added: number; skipped: string[] } {
    let addedCount = 0;
    const skippedNis: string[] = [];

    students.forEach(s => {
      const existing = this.state.students.some(old => old.nis === s.nis);
      if (existing) {
        skippedNis.push(s.nis);
      } else {
        const newStudent: Student = {
          ...s,
          id: `std-${generateId()}`
        };
        this.state.students.push(newStudent);
        addedCount++;
      }
    });

    if (addedCount > 0) {
      this.addLog('admin', 'admin', `Menambahkan ${addedCount} siswa baru secara kolektif`);
      this.save();
    }

    return { added: addedCount, skipped: skippedNis };
  }

  updateStudent(id: string, updates: Partial<Omit<Student, 'id'>>): Student {
    const idx = this.state.students.findIndex(s => s.id === id);
    if (idx === -1) throw new Error('Siswa tidak ditemukan');
    this.state.students[idx] = { ...this.state.students[idx], ...updates };
    this.addLog('admin', 'admin', `Memperbarui data siswa: ${this.state.students[idx].name}`);
    this.save();
    return this.state.students[idx];
  }

  deleteStudent(id: string) {
    const student = this.state.students.find(s => s.id === id);
    if (!student) throw new Error('Siswa tidak ditemukan');
    this.state.students = this.state.students.filter(s => s.id !== id);
    // clean up attendance
    this.state.attendance = this.state.attendance.filter(a => a.studentId !== id);
    this.addLog('admin', 'admin', `Menghapus data siswa: ${student.name}`);
    this.save();
  }

  // Attendance Management
  getAttendance(date?: string, classId?: string): Attendance[] {
    let filtered = this.state.attendance;
    if (date) {
      filtered = filtered.filter(a => a.date === date);
    }
    if (classId) {
      const studentIdsInClass = this.state.students
        .filter(s => s.classId === classId)
        .map(s => s.id);
      filtered = filtered.filter(a => studentIdsInClass.includes(a.studentId));
    }
    return filtered;
  }

  saveAttendance(records: Omit<Attendance, 'id' | 'updatedAt'>[], user: { name: string, role: string }) {
    if (records.length === 0) return;
    const date = records[0].date;
    const classId = this.state.students.find(s => s.id === records[0].studentId)?.classId || '';
    const className = this.state.classes.find(c => c.id === classId)?.name || 'Kelas';

    const timestamp = new Date().toISOString();

    records.forEach(rec => {
      // Find existing record
      const existingIdx = this.state.attendance.findIndex(
        a => a.studentId === rec.studentId && a.date === rec.date
      );

      if (existingIdx !== -1) {
        // Update
        this.state.attendance[existingIdx] = {
          ...this.state.attendance[existingIdx],
          status: rec.status,
          notes: rec.notes,
          updatedAt: timestamp,
          updatedBy: user.name
        };
      } else {
        // Insert
        this.state.attendance.push({
          id: `att-${generateId()}`,
          studentId: rec.studentId,
          date: rec.date,
          status: rec.status,
          notes: rec.notes,
          updatedAt: timestamp,
          updatedBy: user.name
        });
      }
    });

    this.addLog(
      user.role === 'admin' ? 'admin' : 'guru',
      user.role as 'admin' | 'guru',
      `Menyimpan kehadiran ${className} untuk tanggal ${date}`
    );
    this.save();
  }

  // Settings Management
  getSettings(): SchoolSettings {
    return this.state.settings;
  }

  updateSettings(updates: Partial<SchoolSettings>, updaterRole: 'admin' | 'guru', updaterName: string) {
    this.state.settings = { ...this.state.settings, ...updates };
    
    // Auto-update users display names if changed
    if (updates.namaGuru) {
      const uIdx = this.state.users.findIndex(u => u.username === 'guru');
      if (uIdx !== -1) this.state.users[uIdx].name = updates.namaGuru;
    }
    if (updates.namaAdmin) {
      const uIdx = this.state.users.findIndex(u => u.username === 'admin');
      if (uIdx !== -1) this.state.users[uIdx].name = updates.namaAdmin;
    }

    this.addLog(
      updaterRole,
      updaterRole,
      `Memperbarui Pengaturan Sekolah dan Informasi Kepala Sekolah`
    );
    this.save();
    return this.state.settings;
  }

  // Logs
  getLogs(): ActivityLog[] {
    // Return logs sorted newest first
    return [...this.state.activityLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  addLog(username: string, role: 'admin' | 'guru', action: string) {
    const timestamp = new Date().toISOString();
    this.state.activityLogs.push({
      id: `log-${generateId()}`,
      username,
      role,
      action,
      timestamp
    });
    // Keep logs length under 100
    if (this.state.activityLogs.length > 100) {
      this.state.activityLogs.shift();
    }
  }

  // Sync Sandbox
  getSyncConfig(): SyncConfig {
    return this.state.syncConfig;
  }

  updateSyncConfig(updates: Partial<SyncConfig>) {
    this.state.syncConfig = { ...this.state.syncConfig, ...updates };
    this.save();
    return this.state.syncConfig;
  }

  runSync(username: string): SyncConfig {
    this.state.syncConfig.status = 'running';
    const timestamp = new Date().toLocaleString('id-ID');
    
    this.state.syncConfig.logs.unshift(`[${timestamp}] Memulai sinkronisasi data dengan sistem Dapodik...`);
    this.state.syncConfig.logs.unshift(`[${timestamp}] Mengecek koneksi API Endpoint: ${this.state.syncConfig.apiUrl}...`);
    this.state.syncConfig.logs.unshift(`[${timestamp}] Autentikasi token berhasil.`);
    this.state.syncConfig.logs.unshift(`[${timestamp}] Mengirim data ${this.state.classes.length} Kelas dan ${this.state.students.length} Siswa...`);
    this.state.syncConfig.logs.unshift(`[${timestamp}] Mengirim ${this.state.attendance.length} record Kehadiran historis...`);
    
    // Simulate minor delay logic on client side or process immediately on backend
    this.state.syncConfig.status = 'success';
    const finalTime = new Date().toISOString();
    this.state.syncConfig.lastSync = finalTime;
    this.state.syncConfig.logs.unshift(`[${timestamp}] Sinkronisasi SUKSES. Semua data berhasil disinkronkan.`);
    
    this.addLog('admin', 'admin', 'Melakukan Sinkronisasi Data Kehadiran ke server pihak ketiga (Dapodik API)');
    this.save();
    return this.state.syncConfig;
  }

  // Get MySQL Schema file representation with live database state synchronization
  getMySQLSchema(): string {
    const escapeSQL = (val: any): string => {
      if (val === null || val === undefined) return 'NULL';
      const str = String(val);
      return `'${str.replace(/'/g, "''")}'`;
    };

    // 1. Settings SQL
    const s = this.state.settings;
    const settingsSQL = `INSERT INTO tbl_sekolah_settings (id, nama_sekolah, alamat_sekolah, kepala_sekolah, nip_kepala_sekolah, nama_guru_default, nama_admin_default, tahun_ajaran, semester)
VALUES (1, ${escapeSQL(s.namaSekolah)}, ${escapeSQL(s.alamatSekolah)}, ${escapeSQL(s.kepalaSekolah)}, ${escapeSQL(s.nipKepalaSekolah)}, ${escapeSQL(s.namaGuru)}, ${escapeSQL(s.namaAdmin)}, ${escapeSQL(s.tahunAjaran)}, ${escapeSQL(s.semester)})
ON DUPLICATE KEY UPDATE 
  nama_sekolah = VALUES(nama_sekolah),
  alamat_sekolah = VALUES(alamat_sekolah),
  kepala_sekolah = VALUES(kepala_sekolah),
  nip_kepala_sekolah = VALUES(nip_kepala_sekolah),
  nama_guru_default = VALUES(nama_guru_default),
  nama_admin_default = VALUES(nama_admin_default),
  tahun_ajaran = VALUES(tahun_ajaran),
  semester = VALUES(semester);`;

    // 2. Classes SQL
    let classesSQL = '-- No classes data recorded';
    if (this.state.classes.length > 0) {
      classesSQL = `INSERT INTO tbl_kelas (id, nama_kelas) VALUES\n` + 
        this.state.classes.map(c => `(${escapeSQL(c.id)}, ${escapeSQL(c.name)})`).join(',\n') + 
        `\nON DUPLICATE KEY UPDATE nama_kelas = VALUES(nama_kelas);`;
    }

    // 3. Users SQL
    let usersSQL = '-- No users data recorded';
    if (this.state.users.length > 0) {
      usersSQL = `INSERT INTO tbl_pengguna (id, username, password, role, nama, class_id) VALUES\n` +
        this.state.users.map(u => {
          const pwd = u.password || (u.role === 'admin' ? 'admin123' : 'guru123');
          return `(${escapeSQL(u.id)}, ${escapeSQL(u.username)}, ${escapeSQL(pwd)}, ${escapeSQL(u.role)}, ${escapeSQL(u.name)}, ${escapeSQL(u.classId)})`;
        }).join(',\n') + 
        `\nON DUPLICATE KEY UPDATE username = VALUES(username), password = VALUES(password), role = VALUES(role), nama = VALUES(nama), class_id = VALUES(class_id);`;
    }

    // 4. Students SQL
    let studentsSQL = '-- No students data recorded';
    if (this.state.students.length > 0) {
      studentsSQL = `INSERT INTO tbl_siswa (id, nis, nama_lengkap, jenis_kelamin, class_id) VALUES\n` +
        this.state.students.map(st => 
          `(${escapeSQL(st.id)}, ${escapeSQL(st.nis)}, ${escapeSQL(st.name)}, ${escapeSQL(st.gender)}, ${escapeSQL(st.classId)})`
        ).join(',\n') + 
        `\nON DUPLICATE KEY UPDATE nis = VALUES(nis), nama_lengkap = VALUES(nama_lengkap), jenis_kelamin = VALUES(jenis_kelamin), class_id = VALUES(class_id);`;
    }

    // 5. Attendance SQL (chunked inserts)
    let attendanceSQL = '-- No attendance data recorded';
    if (this.state.attendance.length > 0) {
      const chunks: string[] = [];
      const chunkSize = 100;
      for (let i = 0; i < this.state.attendance.length; i += chunkSize) {
        const chunkData = this.state.attendance.slice(i, i + chunkSize);
        const values = chunkData.map(a => 
          `(${escapeSQL(a.id)}, ${escapeSQL(a.studentId)}, ${escapeSQL(a.date)}, ${escapeSQL(a.status)}, ${escapeSQL(a.notes)}, ${escapeSQL(a.updatedBy || 'Sistem')})`
        ).join(',\n');
        chunks.push(`INSERT INTO tbl_kehadiran (id, student_id, tanggal, status, keterangan, updated_by) VALUES\n${values}\nON DUPLICATE KEY UPDATE status = VALUES(status), keterangan = VALUES(keterangan), updated_by = VALUES(updated_by);`);
      }
      attendanceSQL = chunks.join('\n\n');
    }

    // 6. Logs SQL
    let logsSQL = '-- No activity logs recorded';
    if (this.state.activityLogs.length > 0) {
      const latestLogs = this.state.activityLogs.slice(-100);
      logsSQL = `INSERT INTO tbl_log_aktivitas (id, username, role, aksi, timestamp) VALUES\n` +
        latestLogs.map(l => 
          `(${escapeSQL(l.id)}, ${escapeSQL(l.username)}, ${escapeSQL(l.role)}, ${escapeSQL(l.action)}, ${escapeSQL(l.timestamp)})`
        ).join(',\n') + 
        `\nON DUPLICATE KEY UPDATE username = VALUES(username), role = VALUES(role), aksi = VALUES(aksi), timestamp = VALUES(timestamp);`;
    }

    return `-- ====================================================================
-- SKEMA DATABASE RELASIONAL: SISTEM KEHADIRAN SISWA PROFESIONAL (MYSQL)
-- Dibuat otomatis untuk Kemudahan Pelaporan Bulanan & Integrasi Hosting
-- Di-sinkronisasi secara real-time dari data aplikasi aktif
-- Tanggal Pembuatan Ekspor: ${new Date().toLocaleString('id-ID')}
-- ====================================================================

-- CATATAN UNTUK INTEGRASI HOSTING / CPANEL:
-- 1. Silakan buat database terlebih dahulu di cPanel Anda (misalnya: username_school_attendance).
-- 2. Masuk ke phpMyAdmin, klik/pilih nama database yang baru dibuat tersebut di sidebar sebelah kiri.
-- 3. Klik menu "Import" di bagian atas dan pilih file SQL ini.
-- (Baris CREATE DATABASE & USE di bawah ini sengaja dinonaktifkan/dikomentari untuk menghindari error #1044 Access Denied)

-- CREATE DATABASE IF NOT EXISTS school_attendance_db;
-- USE school_attendance_db;

-- --------------------------------------------------------------------
-- DEFENISI TABEL-TABEL (DDL)
-- --------------------------------------------------------------------

-- 1. Tabel Sekolah & Pengaturan (Settings)
CREATE TABLE IF NOT EXISTS tbl_sekolah_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama_sekolah VARCHAR(150) NOT NULL,
    alamat_sekolah TEXT NOT NULL,
    kepala_sekolah VARCHAR(100) NOT NULL,
    nip_kepala_sekolah VARCHAR(30) NOT NULL,
    nama_guru_default VARCHAR(100) NOT NULL,
    nama_admin_default VARCHAR(100) NOT NULL,
    tahun_ajaran VARCHAR(20) NOT NULL,
    semester VARCHAR(10) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Tabel Kelas (Classes)
CREATE TABLE IF NOT EXISTS tbl_kelas (
    id VARCHAR(50) PRIMARY KEY,
    nama_kelas VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Tabel Pengguna (Users / Authentications)
CREATE TABLE IF NOT EXISTS tbl_pengguna (
    id VARCHAR(50) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'guru') NOT NULL,
    nama VARCHAR(100) NOT NULL,
    class_id VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES tbl_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Tabel Siswa (Students)
CREATE TABLE IF NOT EXISTS tbl_siswa (
    id VARCHAR(50) PRIMARY KEY,
    nis VARCHAR(20) UNIQUE NOT NULL,
    nama_lengkap VARCHAR(100) NOT NULL,
    jenis_kelamin ENUM('L', 'P') NOT NULL,
    class_id VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES tbl_kelas(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Tabel Kehadiran (Attendance)
CREATE TABLE IF NOT EXISTS tbl_kehadiran (
    id VARCHAR(50) PRIMARY KEY,
    student_id VARCHAR(50) NOT NULL,
    tanggal DATE NOT NULL,
    status ENUM('H', 'S', 'I', 'A') NOT NULL,
    keterangan VARCHAR(255) NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    updated_by VARCHAR(100) NOT NULL,
    UNIQUE KEY uq_siswa_tanggal (student_id, tanggal),
    FOREIGN KEY (student_id) REFERENCES tbl_siswa(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Tabel Log Aktivitas (Activity Logs)
CREATE TABLE IF NOT EXISTS tbl_log_aktivitas (
    id VARCHAR(50) PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    role VARCHAR(20) NOT NULL,
    aksi TEXT NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ====================================================================
-- SEED DATA & BACKUP INTEGRASI AKTIF (DML)
-- ====================================================================

-- A. Sinkronisasi Data Pengaturan Sekolah
${settingsSQL}

-- B. Sinkronisasi Data Kelas
${classesSQL}

-- C. Sinkronisasi Data Pengguna
${usersSQL}

-- D. Sinkronisasi Data Siswa Aktif
${studentsSQL}

-- E. Sinkronisasi Data Histori Kehadiran Siswa
${attendanceSQL}

-- F. Sinkronisasi Data Log Aktivitas Sistem
${logsSQL}

-- ====================================================================
-- INDEKS TAMBAHAN UNTUK OPTIMALISASI QUERY LAPORAN BULANAN
-- ====================================================================
CREATE INDEX idx_kehadiran_tanggal ON tbl_kehadiran(tanggal);
CREATE INDEX idx_kehadiran_status ON tbl_kehadiran(status);
CREATE INDEX idx_siswa_kelas ON tbl_siswa(class_id);
`;
  }
}
