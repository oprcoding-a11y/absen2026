/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Client-Side Local Storage Database Router for "Mode Lokal Mandiri"
// Seamless failover if standard /api/ endpoints are not running (e.g., hosted on static PHP/HTML shared hosting)

import { User, Class, Student, SchoolSettings, Attendance, ActivityLog, SyncConfig } from '../types';
import { safeStorage } from './safeStorage';

interface DBState {
  users: User[];
  classes: Class[];
  students: Student[];
  settings: SchoolSettings;
  attendance: Attendance[];
  activityLogs: ActivityLog[];
  syncConfig: SyncConfig;
}

const LOCAL_DB_KEY = 'presensi_local_db_state';
const SEED_FLAG_KEY = 'presensi_local_db_seeded';

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 9);

// Get current state from localStorage or initialize with empty template
export function getLocalState(): DBState {
  const data = safeStorage.getItem(LOCAL_DB_KEY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      console.error('Failed to parse local DB state, resetting', e);
    }
  }

  // Temporary skeleton while loading seed
  return {
    users: [
      { id: 'usr-1', username: 'admin', role: 'admin', name: 'Operator' },
      { id: 'usr-2', username: 'guru', role: 'guru', name: 'Abdul', classId: 'cls-1' }
    ],
    classes: [
      { id: 'cls-1', name: 'Kelas 1A' },
      { id: 'cls-2', name: 'Kelas 1B' }
    ],
    students: [],
    settings: {
      kepalaSekolah: 'Drs. H. Mulyono, M.Pd',
      nipKepalaSekolah: '19750812 200003 1 002',
      namaGuru: 'Siti Aminah, S.Pd',
      namaAdmin: 'Budi Santoso, S.Kom',
      namaSekolah: 'SD Negeri Menteng Atas 05',
      alamatSekolah: 'Jl. Merdeka No. 45, Jakarta Pusat, DKI Jakarta',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil'
    },
    attendance: [],
    activityLogs: [
      { id: 'log-1', username: 'admin', role: 'admin', action: 'Inisialisasi Mode Lokal Mandiri terenkripsi', timestamp: new Date().toISOString() }
    ],
    syncConfig: {
      apiUrl: 'https://api.kemdikbud.go.id/dapodik/sync/v2',
      apiToken: 'dapodik_sync_token_secure_xyz789',
      status: 'idle',
      logs: ['Mode Lokal Mandiri aktif.', 'Semua data tersimpan aman di browser Anda.']
    }
  };
}

// Save state to localStorage
export function saveLocalState(state: DBState) {
  safeStorage.setItem(LOCAL_DB_KEY, JSON.stringify(state));
}

// Add activity log to local DB
export function addLocalLog(username: string, role: 'admin' | 'guru', action: string) {
  const state = getLocalState();
  const log: ActivityLog = {
    id: `log-${generateId()}`,
    username,
    role,
    action,
    timestamp: new Date().toISOString()
  };
  state.activityLogs.push(log);
  // Cap at 200 logs
  if (state.activityLogs.length > 200) {
    state.activityLogs.shift();
  }
  saveLocalState(state);
}

// Perform initial seed of database from db.json static file if not already seeded
export async function seedLocalDb() {
  if (safeStorage.getItem(SEED_FLAG_KEY) === 'true') {
    return;
  }

  try {
    const response = await fetch('./db.json');
    if (response.ok) {
      const dbSeed = await response.json();
      if (dbSeed && dbSeed.users && dbSeed.classes) {
        saveLocalState(dbSeed);
        safeStorage.setItem(SEED_FLAG_KEY, 'true');
        console.log('Local DB successfully seeded with standard configuration data!');
      }
    }
  } catch (err) {
    console.warn('Could not load online db.json seed, using client defaults', err);
  }
}

// Handle client-side mock routing for /api/* requests
export async function handleLocalRequest(url: string, options?: RequestInit): Promise<Response> {
  await seedLocalDb(); // Ensure database has been seeded

  const state = getLocalState();
  const method = options?.method?.toUpperCase() || 'GET';
  const urlObj = new URL(url, window.location.origin);
  const path = urlObj.pathname;
  const searchParams = urlObj.searchParams;

  const makeJSONResponse = (status: number, data: any) => {
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    // 1. Authentication: POST /api/auth/login
    if (path === '/api/auth/login' && method === 'POST') {
      const { username, password } = JSON.parse(options?.body as string || '{}');
      if (!username || !password) {
        return makeJSONResponse(400, { error: 'Username dan Password wajib diisi!' });
      }

      const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');
      const user = state.users.find(u => u.username === cleanUsername);

      if (!user) {
        return makeJSONResponse(401, { error: 'Akun tidak ditemukan!' });
      }

      const expectedPassword = user.password || (user.role === 'admin' ? 'admin123' : 'guru123');
      if (password !== expectedPassword) {
        return makeJSONResponse(401, { error: 'Password salah!' });
      }

      addLocalLog(user.username, user.role, `Berhasil login ke sistem melalui antarmuka Lokal`);

      return makeJSONResponse(200, {
        success: true,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          name: user.name,
          classId: user.classId
        }
      });
    }

    // 2. Settings: GET /api/settings
    if (path === '/api/settings' && method === 'GET') {
      return makeJSONResponse(200, state.settings);
    }

    // Settings: POST /api/settings
    if (path === '/api/settings' && method === 'POST') {
      const { settings, user } = JSON.parse(options?.body as string || '{}');
      if (!settings || !user) {
        return makeJSONResponse(400, { error: 'Payload tidak lengkap' });
      }

      state.settings = { ...state.settings, ...settings };
      saveLocalState(state);
      addLocalLog(user.username || 'admin', user.role || 'admin', `Memperbarui pengaturan sekolah`);

      return makeJSONResponse(200, { success: true, settings: state.settings });
    }

    // 3. Classes: GET /api/classes
    if (path === '/api/classes' && method === 'GET') {
      return makeJSONResponse(200, state.classes);
    }

    // Classes: POST /api/classes
    if (path === '/api/classes' && method === 'POST') {
      const { name } = JSON.parse(options?.body as string || '{}');
      if (!name) return makeJSONResponse(400, { error: 'Nama kelas wajib diisi' });

      const newClass: Class = {
        id: `cls-${generateId()}`,
        name
      };

      state.classes.push(newClass);
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Menambahkan kelas baru: ${name}`);

      return makeJSONResponse(200, { success: true, data: newClass });
    }

    // Classes: PUT /api/classes/:id
    if (path.startsWith('/api/classes/') && method === 'PUT') {
      const id = path.split('/').pop() || '';
      const { name } = JSON.parse(options?.body as string || '{}');
      if (!name) return makeJSONResponse(400, { error: 'Nama kelas wajib diisi' });

      const idx = state.classes.findIndex(c => c.id === id);
      if (idx === -1) return makeJSONResponse(404, { error: 'Kelas tidak ditemukan' });

      const oldName = state.classes[idx].name;
      state.classes[idx].name = name;
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Mengubah nama kelas dari ${oldName} menjadi ${name}`);

      return makeJSONResponse(200, { success: true, data: state.classes[idx] });
    }

    // Classes: DELETE /api/classes/:id
    if (path.startsWith('/api/classes/') && method === 'DELETE') {
      const id = path.split('/').pop() || '';
      
      const hasStudents = state.students.some(s => s.classId === id);
      if (hasStudents) {
        return makeJSONResponse(400, { error: 'Kelas tidak dapat dihapus karena masih memiliki siswa terdaftar.' });
      }

      state.classes = state.classes.filter(c => c.id !== id);
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Menghapus kelas dengan ID: ${id}`);

      return makeJSONResponse(200, { success: true });
    }

    // 4. Students: GET /api/students
    if (path === '/api/students' && method === 'GET') {
      return makeJSONResponse(200, state.students);
    }

    // Students: POST /api/students
    if (path === '/api/students' && method === 'POST') {
      const studentData = JSON.parse(options?.body as string || '{}');
      if (!studentData.nis || !studentData.name || !studentData.gender || !studentData.classId) {
        return makeJSONResponse(400, { error: 'Lengkapi semua field data siswa!' });
      }

      const newStudent: Student = {
        ...studentData,
        id: `std-${generateId()}`
      };

      state.students.push(newStudent);
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Menambahkan siswa baru: ${newStudent.name} (NIS: ${newStudent.nis})`);

      return makeJSONResponse(200, { success: true, data: newStudent });
    }

    // Students: Bulk upload POST /api/students/bulk
    if (path === '/api/students/bulk' && method === 'POST') {
      const { students } = JSON.parse(options?.body as string || '{}');
      if (!Array.isArray(students)) {
        return makeJSONResponse(400, { error: 'Payload siswa tidak valid' });
      }

      let addedCount = 0;
      const skippedNis: string[] = [];

      students.forEach((s: any) => {
        const existing = state.students.some(old => old.nis === s.nis);
        if (existing) {
          skippedNis.push(s.nis);
        } else {
          const newStudent: Student = {
            ...s,
            id: `std-${generateId()}`
          };
          state.students.push(newStudent);
          addedCount++;
        }
      });

      if (addedCount > 0) {
        saveLocalState(state);
        addLocalLog('admin', 'admin', `Menambahkan ${addedCount} siswa baru secara kolektif`);
      }

      return makeJSONResponse(200, { success: true, added: addedCount, skipped: skippedNis });
    }

    // Students: PUT /api/students/:id
    if (path.startsWith('/api/students/') && method === 'PUT') {
      const id = path.split('/').pop() || '';
      const updates = JSON.parse(options?.body as string || '{}');

      const idx = state.students.findIndex(s => s.id === id);
      if (idx === -1) return makeJSONResponse(404, { error: 'Siswa tidak ditemukan' });

      state.students[idx] = { ...state.students[idx], ...updates };
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Memperbarui data siswa: ${state.students[idx].name}`);

      return makeJSONResponse(200, { success: true, data: state.students[idx] });
    }

    // Students: DELETE /api/students/:id
    if (path.startsWith('/api/students/') && method === 'DELETE') {
      const id = path.split('/').pop() || '';
      
      const student = state.students.find(s => s.id === id);
      if (!student) return makeJSONResponse(404, { error: 'Siswa tidak ditemukan' });

      state.students = state.students.filter(s => s.id !== id);
      // Clean up attendance records for deleted student
      state.attendance = state.attendance.filter(a => a.studentId !== id);

      saveLocalState(state);
      addLocalLog('admin', 'admin', `Menghapus siswa: ${student.name}`);

      return makeJSONResponse(200, { success: true });
    }

    // 5. Users: GET /api/users
    if (path === '/api/users' && method === 'GET') {
      return makeJSONResponse(200, state.users);
    }

    // Users: POST /api/users
    if (path === '/api/users' && method === 'POST') {
      const userData = JSON.parse(options?.body as string || '{}');
      if (!userData.username || !userData.role || !userData.name) {
        return makeJSONResponse(400, { error: 'Lengkapi semua field data pengguna' });
      }

      const cleanUsername = userData.username.trim().toLowerCase().replace(/^@/, '');
      const exists = state.users.some(u => u.username === cleanUsername);
      if (exists) return makeJSONResponse(400, { error: 'Username sudah digunakan oleh akun lain!' });

      const newUser: User = {
        id: `usr-${generateId()}`,
        username: cleanUsername,
        password: userData.password || 'guru123',
        role: userData.role,
        name: userData.name,
        classId: userData.classId || undefined
      };

      state.users.push(newUser);
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Membuat akun pengguna baru: ${newUser.name}`);

      return makeJSONResponse(200, { success: true, data: newUser });
    }

    // Users: PUT /api/users/:id
    if (path.startsWith('/api/users/') && method === 'PUT') {
      const id = path.split('/').pop() || '';
      const updates = JSON.parse(options?.body as string || '{}');

      const idx = state.users.findIndex(u => u.id === id);
      if (idx === -1) return makeJSONResponse(404, { error: 'Pengguna tidak ditemukan' });

      state.users[idx] = { ...state.users[idx], ...updates };
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Memperbarui data pengguna: ${state.users[idx].name}`);

      return makeJSONResponse(200, { success: true, data: state.users[idx] });
    }

    // Users: DELETE /api/users/:id
    if (path.startsWith('/api/users/') && method === 'DELETE') {
      const id = path.split('/').pop() || '';

      const user = state.users.find(u => u.id === id);
      if (!user) return makeJSONResponse(404, { error: 'Pengguna tidak ditemukan' });
      if (user.username === 'admin') return makeJSONResponse(400, { error: 'Akun Admin utama tidak dapat dihapus!' });

      state.users = state.users.filter(u => u.id !== id);
      saveLocalState(state);
      addLocalLog('admin', 'admin', `Menghapus pengguna: ${user.name}`);

      return makeJSONResponse(200, { success: true });
    }

    // 6. Attendance: GET /api/attendance
    if (path === '/api/attendance' && method === 'GET') {
      const classId = searchParams.get('classId');
      const date = searchParams.get('date');

      let list = state.attendance;
      if (classId) {
        // Filter students of this class, then match attendance
        const studentIdsOfClass = state.students.filter(s => s.classId === classId).map(s => s.id);
        list = list.filter(a => studentIdsOfClass.includes(a.studentId));
      }
      if (date) {
        list = list.filter(a => a.date === date);
      }

      return makeJSONResponse(200, list);
    }

    // Attendance: POST /api/attendance
    if (path === '/api/attendance' && method === 'POST') {
      const { attendanceList, date, classId, user } = JSON.parse(options?.body as string || '{}');
      if (!Array.isArray(attendanceList) || !date) {
        return makeJSONResponse(400, { error: 'Data absensi atau tanggal tidak lengkap!' });
      }

      let updatedCount = 0;
      attendanceList.forEach((att: any) => {
        // Find existing record for student on this date
        const idx = state.attendance.findIndex(a => a.studentId === att.studentId && a.date === date);
        if (idx !== -1) {
          state.attendance[idx].status = att.status;
          state.attendance[idx].notes = att.notes || undefined;
          state.attendance[idx].updatedAt = new Date().toISOString();
          state.attendance[idx].updatedBy = user?.name || 'Sistem';
        } else {
          state.attendance.push({
            id: `att-${generateId()}`,
            studentId: att.studentId,
            date,
            status: att.status,
            notes: att.notes || undefined,
            updatedAt: new Date().toISOString(),
            updatedBy: user?.name || 'Sistem'
          });
        }
        updatedCount++;
      });

      saveLocalState(state);

      const targetClass = state.classes.find(c => c.id === classId);
      const className = targetClass ? targetClass.name : 'Rombel';
      addLocalLog(user?.username || 'guru', user?.role || 'guru', `Menginput rekap absensi harian kelas ${className} untuk tanggal ${date}`);

      return makeJSONResponse(200, { success: true, message: `Berhasil menginput data ${updatedCount} siswa.` });
    }

    // 7. Logs: GET /api/logs
    if (path === '/api/logs' && method === 'GET') {
      return makeJSONResponse(200, state.activityLogs);
    }

    // Logs: POST /api/logs
    if (path === '/api/logs' && method === 'POST') {
      const { clear } = JSON.parse(options?.body as string || '{}');
      if (clear) {
        state.activityLogs = [{
          id: `log-${generateId()}`,
          username: 'admin',
          role: 'admin',
          action: 'Log aktivitas dibersihkan secara lokal',
          timestamp: new Date().toISOString()
        }];
        saveLocalState(state);
      }
      return makeJSONResponse(200, state.activityLogs);
    }

    // 8. Sync: GET /api/sync
    if (path === '/api/sync' && method === 'GET') {
      return makeJSONResponse(200, state.syncConfig);
    }

    // Sync: POST /api/sync
    if (path === '/api/sync' && method === 'POST') {
      const { config } = JSON.parse(options?.body as string || '{}');
      if (config) {
        state.syncConfig = { ...state.syncConfig, ...config };
        saveLocalState(state);
      }
      return makeJSONResponse(200, { success: true, config: state.syncConfig });
    }

    // Sync Run: POST /api/sync/run
    if (path === '/api/sync/run' && method === 'POST') {
      state.syncConfig.status = 'running';
      saveLocalState(state);

      // Emulate latency and successful response
      await new Promise(resolve => setTimeout(resolve, 2000));

      const updatedState = getLocalState();
      updatedState.syncConfig.status = 'success';
      updatedState.syncConfig.logs.unshift(`[${new Date().toLocaleTimeString()}] Sinkronisasi lokal berhasil diselesaikan!`);
      saveLocalState(updatedState);

      return makeJSONResponse(200, { success: true, logs: updatedState.syncConfig.logs });
    }

    // 9. SQL Schema Download Helper: GET /api/db/schema
    if (path === '/api/db/schema' && method === 'GET') {
      const escapeSQL = (val: any): string => {
        if (val === null || val === undefined) return 'NULL';
        const str = String(val);
        return `'${str.replace(/'/g, "''")}'`;
      };

      // Generate dynamic seed sql
      const s = state.settings;
      const settingsSQL = `INSERT INTO tbl_sekolah_settings (id, nama_sekolah, alamat_sekolah, kepala_sekolah, nip_kepala_sekolah, nama_guru_default, nama_admin_default, tahun_ajaran, semester)
VALUES (1, ${escapeSQL(s.namaSekolah)}, ${escapeSQL(s.alamatSekolah)}, ${escapeSQL(s.kepalaSekolah)}, ${escapeSQL(s.nipKepalaSekolah)}, ${escapeSQL(s.namaGuru)}, ${escapeSQL(s.namaAdmin)}, ${escapeSQL(s.tahunAjaran)}, ${escapeSQL(s.semester)})
ON DUPLICATE KEY UPDATE nama_sekolah = VALUES(nama_sekolah), alamat_sekolah = VALUES(alamat_sekolah), kepala_sekolah = VALUES(kepala_sekolah), nip_kepala_sekolah = VALUES(nip_kepala_sekolah), nama_guru_default = VALUES(nama_guru_default), nama_admin_default = VALUES(nama_admin_default), tahun_ajaran = VALUES(tahun_ajaran), semester = VALUES(semester);`;

      let classesSQL = '-- No classes data';
      if (state.classes.length > 0) {
        classesSQL = `INSERT INTO tbl_kelas (id, nama_kelas) VALUES\n` + 
          state.classes.map(c => `(${escapeSQL(c.id)}, ${escapeSQL(c.name)})`).join(',\n') + 
          `\nON DUPLICATE KEY UPDATE nama_kelas = VALUES(nama_kelas);`;
      }

      let usersSQL = '-- No users data';
      if (state.users.length > 0) {
        usersSQL = `INSERT INTO tbl_pengguna (id, username, password, role, nama, class_id) VALUES\n` +
          state.users.map(u => {
            const pwd = u.password || (u.role === 'admin' ? 'admin123' : 'guru123');
            return `(${escapeSQL(u.id)}, ${escapeSQL(u.username)}, ${escapeSQL(pwd)}, ${escapeSQL(u.role)}, ${escapeSQL(u.name)}, ${escapeSQL(u.classId)})`;
          }).join(',\n') + 
          `\nON DUPLICATE KEY UPDATE username = VALUES(username), password = VALUES(password), role = VALUES(role), nama = VALUES(nama), class_id = VALUES(class_id);`;
      }

      let studentsSQL = '-- No students data';
      if (state.students.length > 0) {
        studentsSQL = `INSERT INTO tbl_siswa (id, nis, nama_lengkap, jenis_kelamin, class_id) VALUES\n` +
          state.students.map(st => 
            `(${escapeSQL(st.id)}, ${escapeSQL(st.nis)}, ${escapeSQL(st.name)}, ${escapeSQL(st.gender)}, ${escapeSQL(st.classId)})`
          ).join(',\n') + 
          `\nON DUPLICATE KEY UPDATE nis = VALUES(nis), nama_lengkap = VALUES(nama_lengkap), jenis_kelamin = VALUES(jenis_kelamin), class_id = VALUES(class_id);`;
      }

      let attendanceSQL = '-- No attendance data';
      if (state.attendance.length > 0) {
        const chunks: string[] = [];
        const chunkSize = 100;
        for (let i = 0; i < state.attendance.length; i += chunkSize) {
          const chunkData = state.attendance.slice(i, i + chunkSize);
          const values = chunkData.map(a => 
            `(${escapeSQL(a.id)}, ${escapeSQL(a.studentId)}, ${escapeSQL(a.date)}, ${escapeSQL(a.status)}, ${escapeSQL(a.notes)}, ${escapeSQL(a.updatedBy || 'Sistem')})`
          ).join(',\n');
          chunks.push(`INSERT INTO tbl_kehadiran (id, student_id, tanggal, status, keterangan, updated_by) VALUES\n${values}\nON DUPLICATE KEY UPDATE status = VALUES(status), keterangan = VALUES(keterangan), updated_by = VALUES(updated_by);`);
        }
        attendanceSQL = chunks.join('\n\n');
      }

      const rawSQL = `-- ====================================================================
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

CREATE TABLE IF NOT EXISTS tbl_sekolah_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama_sekolah VARCHAR(150) NOT NULL,
    alamat_sekolah VARCHAR(255) NOT NULL,
    kepala_sekolah VARCHAR(100) NOT NULL,
    nip_kepala_sekolah VARCHAR(50) NULL,
    nama_guru_default VARCHAR(100) NULL,
    nama_admin_default VARCHAR(100) NULL,
    tahun_ajaran VARCHAR(20) NOT NULL,
    semester VARCHAR(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tbl_kelas (
    id VARCHAR(50) PRIMARY KEY,
    nama_kelas VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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

CREATE TABLE IF NOT EXISTS tbl_siswa (
    id VARCHAR(50) PRIMARY KEY,
    nis VARCHAR(20) UNIQUE NOT NULL,
    nama_lengkap VARCHAR(100) NOT NULL,
    jenis_kelamin ENUM('L', 'P') NOT NULL,
    class_id VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES tbl_kelas(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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

CREATE TABLE IF NOT EXISTS tbl_log_aktivitas (
    id VARCHAR(50) PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    role VARCHAR(20) NOT NULL,
    aksi VARCHAR(255) NOT NULL,
    timestamp VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ====================================================================
-- SEED DATA & BACKUP INTEGRASI AKTIF (DML)
-- ====================================================================

${settingsSQL}

${classesSQL}

${usersSQL}

${studentsSQL}

${attendanceSQL}

CREATE INDEX idx_kehadiran_tanggal ON tbl_kehadiran(tanggal);
CREATE INDEX idx_siswa_kelas ON tbl_siswa(class_id);
`;

      return new Response(rawSQL, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' }
      });
    }

    // Default error for unhandled endpoints
    return makeJSONResponse(404, { error: `Endpoint ${method} ${path} tidak ditemukan secara lokal.` });

  } catch (err: any) {
    return makeJSONResponse(500, { error: `Gagal memproses request lokal: ${err.message}` });
  }
}
