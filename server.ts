/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { LocalDB } from './src/server/db';

async function startServer() {
  const app = express();
  const PORT = 3000;
  const db = new LocalDB();

  // Parse JSON payloads
  app.use(express.json());

  // URL Rewrite Middleware for subfolder deployment under Phusion Passenger on cPanel (e.g. /absen)
  app.use((req, res, next) => {
    if (req.url.startsWith('/absen')) {
      const originalUrl = req.url;
      req.url = req.url.substring(6);
      if (!req.url.startsWith('/')) {
        req.url = '/' + req.url;
      }
      console.log(`[Proxy Rewrite] Rewrote ${originalUrl} -> ${req.url}`);
    }
    next();
  });

  // ==========================================
  // API ROUTES
  // ==========================================

  // Authentication
  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan Password wajib diisi!' });
    }

    const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');
    const users = db.getUsers();
    const user = users.find(u => u.username === cleanUsername);

    if (!user) {
      return res.status(401).json({ error: 'Akun tidak ditemukan!' });
    }

    // Check custom password if set, otherwise use default role-based passwords
    const expectedPassword = user.password || (user.role === 'admin' ? 'admin123' : 'guru123');
    if (password !== expectedPassword) {
      return res.status(401).json({ error: 'Password salah!' });
    }

    // Record login log
    db.addLog(user.username, user.role, `Berhasil login ke sistem melalui antarmuka web`);

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        name: user.name,
        classId: user.classId
      }
    });
  });

  // Settings
  app.get('/api/settings', (req, res) => {
    res.json(db.getSettings());
  });

  app.post('/api/settings', (req, res) => {
    const { settings, user } = req.body;
    if (!settings || !user) {
      return res.status(400).json({ error: 'Payload tidak lengkap' });
    }
    try {
      const updated = db.updateSettings(settings, user.role, user.name);
      res.json({ success: true, settings: updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Classes
  app.get('/api/classes', (req, res) => {
    res.json(db.getClasses());
  });

  app.post('/api/classes', (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama kelas wajib diisi' });
    try {
      const newClass = db.addClass(name);
      res.json({ success: true, data: newClass });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/classes/:id', (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama kelas wajib diisi' });
    try {
      const updated = db.updateClass(req.params.id, name);
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/classes/:id', (req, res) => {
    try {
      db.deleteClass(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Students
  app.get('/api/students', (req, res) => {
    res.json(db.getStudents());
  });

  app.post('/api/students', (req, res) => {
    const { nis, name, gender, classId } = req.body;
    if (!nis || !name || !gender || !classId) {
      return res.status(400).json({ error: 'Data siswa tidak lengkap' });
    }
    
    // Check duplication of NIS
    const existing = db.getStudents().some(s => s.nis === nis);
    if (existing) {
      return res.status(400).json({ error: `Siswa dengan NIS ${nis} sudah terdaftar!` });
    }

    try {
      const newStudent = db.addStudent({ nis, name, gender, classId });
      res.json({ success: true, data: newStudent });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/students/bulk', (req, res) => {
    const { students } = req.body;
    if (!students || !Array.isArray(students)) {
      return res.status(400).json({ error: 'Payload data siswa tidak valid' });
    }

    const validStudents = students.filter(s => s.nis && s.name && s.gender && s.classId);
    if (validStudents.length === 0) {
      return res.status(400).json({ error: 'Tidak ada data siswa valid untuk diimpor' });
    }

    try {
      const result = db.addStudentsBulk(validStudents);
      res.json({ success: true, ...result });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/students/:id', (req, res) => {
    try {
      const updated = db.updateStudent(req.params.id, req.body);
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/students/:id', (req, res) => {
    try {
      db.deleteStudent(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Users Management
  app.get('/api/users', (req, res) => {
    res.json(db.getUsers());
  });

  app.post('/api/users', (req, res) => {
    const { username, role, name, classId, password } = req.body;
    if (!username || !role || !name) {
      return res.status(400).json({ error: 'Data pengguna tidak lengkap' });
    }
    
    const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');
    const existing = db.getUsers().some(u => u.username === cleanUsername);
    if (existing) {
      return res.status(400).json({ error: `Username ${username} sudah digunakan!` });
    }

    try {
      const newUser = db.addUser({ username: cleanUsername, role, name, classId, password });
      res.json({ success: true, data: newUser });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/users/:id', (req, res) => {
    try {
      const payload = { ...req.body };
      if (payload.username) {
        payload.username = payload.username.trim().toLowerCase().replace(/^@/, '');
      }
      const updated = db.updateUser(req.params.id, payload);
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/users/:id', (req, res) => {
    try {
      db.deleteUser(req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Attendance
  app.get('/api/attendance', (req, res) => {
    const { date, classId } = req.query;
    res.json(db.getAttendance(date as string, classId as string));
  });

  app.post('/api/attendance', (req, res) => {
    const { records, user } = req.body;
    if (!records || !user) {
      return res.status(400).json({ error: 'Data kehadiran tidak lengkap' });
    }
    try {
      db.saveAttendance(records, user);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Logs
  app.get('/api/logs', (req, res) => {
    res.json(db.getLogs());
  });

  app.post('/api/logs', (req, res) => {
    const { username, role, action } = req.body;
    if (!username || !role || !action) {
      return res.status(400).json({ error: 'Data log tidak lengkap' });
    }
    db.addLog(username, role, action);
    res.json({ success: true, logs: db.getLogs() });
  });

  // Sync Sandbox
  app.get('/api/sync', (req, res) => {
    res.json(db.getSyncConfig());
  });

  app.post('/api/sync', (req, res) => {
    try {
      const updated = db.updateSyncConfig(req.body);
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/sync/run', (req, res) => {
    const { username } = req.body;
    try {
      const config = db.runSync(username || 'admin');
      res.json({ success: true, data: config });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Schema Download Route
  app.get('/api/db/schema', (req, res) => {
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Content-Disposition', 'attachment; filename=school_attendance_db.sql');
    res.send(db.getMySQLSchema());
  });

  // Serve db.json static file directly for client seeding
  app.get('/db.json', (req, res) => {
    res.sendFile(path.join(process.cwd(), 'db.json'));
  });

  // ==========================================
  // VITE & STATIC FILE SERVING
  // ==========================================
  const serveStatic = () => {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  };

  if (process.env.NODE_ENV !== 'production') {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (err) {
      console.warn('[Server] Gagal memuat Vite dev server, beralih ke mode produksi:', err);
      serveStatic();
    }
  } else {
    serveStatic();
  }

  // Phusion Passenger / Production Port binding
  if (process.env.PORT) {
    app.listen(process.env.PORT, () => {
      console.log(`Server Sistem Kehadiran Siswa berjalan pada port/socket Passenger: ${process.env.PORT}`);
    });
  } else {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server Sistem Kehadiran Siswa berjalan pada http://localhost:${PORT}`);
    });
  }
}

startServer();
