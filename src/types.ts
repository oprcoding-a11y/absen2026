/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Role = 'admin' | 'guru';

export interface User {
  id: string;
  username: string;
  role: Role;
  name: string;
  classId?: string; // Optional: specific class assigned to this teacher
  password?: string; // Optional: custom password
}

export interface Student {
  id: string;
  nis: string;
  name: string;
  gender: 'L' | 'P'; // Laki-laki / Perempuan
  classId: string;
}

export interface Class {
  id: string;
  name: string;
}

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A'; // Hadir, Sakit, Izin, Alpa

export interface Attendance {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  notes?: string;
  updatedAt: string;
  updatedBy: string; // User's name or role
}

export interface SchoolSettings {
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  namaGuru: string;
  namaAdmin: string;
  namaSekolah: string;
  alamatSekolah: string;
  tahunAjaran: string;
  semester: string;
}

export interface ActivityLog {
  id: string;
  username: string;
  role: Role;
  action: string;
  timestamp: string;
}

export interface SyncConfig {
  apiUrl: string;
  apiToken: string;
  lastSync?: string;
  status: 'idle' | 'running' | 'success' | 'failed';
  logs: string[];
}
