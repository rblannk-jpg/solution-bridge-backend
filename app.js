/**
 * cPanel / CloudLinux Phusion Passenger Entry Point
 * 
 * Many cPanel hosts (including ExonHost) look for a root-level startup file like `app.js`.
 * This wrapper forwards execution directly to the compiled production build in `dist/index.js`.
 */
require('./dist/index.js');
