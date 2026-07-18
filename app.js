// app.js
// Entry point for cPanel / Phusion Passenger hosting environments
// This file requires the compiled production server.

// Ensure current working directory is set to the directory of app.js
// This prevents path resolution issues in cPanel Phusion Passenger
process.chdir(__dirname);

// Set node environment to production
process.env.NODE_ENV = 'production';

// Import and run the compiled server bundle
require('./dist/server.cjs');

