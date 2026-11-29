# 🚀 Beginner-Friendly Deployment Guide: Node.js Backend on ExonHost cPanel

Welcome! This step-by-step guide is designed specifically for deploying the **SolutionBridge Backend** on **ExonHost cPanel** (or any CloudLinux/cPanel host with the "Setup Node.js App" tool).

Even if this is your very first time deploying a Node.js project, just follow these steps in order.

---

## 📋 Table of Contents
1. [Architecture Overview & Understanding cPanel Node.js](#1-architecture-overview)
2. [Step 1: Set Up Your Subdomain (e.g., `api.yourdomain.com`)](#step-1-set-up-your-subdomain)
3. [Step 2: Database Setup (PostgreSQL)](#step-2-database-setup-postgresql)
4. [Step 3: Prepare the Code Locally (Build TypeScript)](#step-3-prepare-the-code-locally)
5. [Step 4: Create the Node.js App in cPanel](#step-4-create-the-nodejs-app-in-cpanel)
6. [Step 5: Upload Files via cPanel File Manager](#step-5-upload-files-via-cpanel-file-manager)
7. [Step 6: Configure `.env` on cPanel](#step-6-configure-env-on-cpanel)
8. [Step 7: Install Dependencies via cPanel Terminal](#step-7-install-dependencies-via-cpanel-terminal)
9. [Step 8: Start & Test the Application](#step-8-start--test-the-application)
10. [Step 9: Enable Free SSL (HTTPS)](#step-9-enable-free-ssl-https)
11. [Troubleshooting & Common Issues](#troubleshooting--common-issues)

---

## 1. Architecture Overview

### How cPanel Runs Node.js:
- cPanel uses an engine called **Phusion Passenger**.
- Instead of running `npm run dev` in a terminal window, cPanel manages the Node process automatically in the background.
- Because this project is written in **TypeScript**, you must compile it into JavaScript (`dist/`) before or during deployment.
- cPanel will execute `app.js` (or `dist/index.js`), which connects to your PostgreSQL database and serves both the API and the Admin Dashboard.

---

## Step 1: Set Up Your Subdomain

It is recommended to run your backend on a subdomain like `api.yourdomain.com` or `backend.yourdomain.com`.

1. Log in to your **ExonHost cPanel**.
2. In the search bar at the top, type **Domains** and click on **Domains** (or **Subdomains** on older cPanel themes).
3. Click **Create A New Domain**.
4. Enter your desired subdomain:
   - Example: `api.solutionbridge.net`
5. **Uncheck** *"Share document root"*.
6. Set the **Document Root** folder to: `public_html/api` (or `api.solutionbridge.net`).
7. Click **Submit**.

---

## Step 2: Database Setup (PostgreSQL)

This backend requires **PostgreSQL**. Choose whichever option matches your ExonHost plan:

### Option A: Using ExonHost cPanel PostgreSQL (If enabled on your plan)
1. In cPanel, find **PostgreSQL Databases** under the *Databases* section.
2. **Create Database:** Enter a name (e.g. `solutionbridge` → will become `cpaneluser_solutionbridge`). Click **Create Database**.
3. **Create User:** Under "Add New User", create a username (e.g. `dbuser`) and generate a strong password. Click **Create User**.
4. **Grant Privileges:** Under "Add User to Database", select the user and database you just created, click **Add**, and select **ALL PRIVILEGES**.
5. Save your database details:
   - **Host:** `localhost` (or `127.0.0.1`)
   - **Port:** `5432`
   - **Database Name:** `cpaneluser_solutionbridge`
   - **Username:** `cpaneluser_dbuser`
   - **Password:** `<your-password>`

### Option B: Free Cloud PostgreSQL (Recommended if your cPanel plan only has MySQL)
Many shared hosting cPanel accounts do not include PostgreSQL or have strict connection limits. In that case, **[Neon.tech](https://neon.tech)** or **[Supabase](https://supabase.com)** provides a completely free, fast PostgreSQL database:
1. Go to [Neon.tech](https://neon.tech) and create a free account.
2. Create a new project (e.g., `solutionbridge-db`). Select the nearest region (e.g., Singapore).
3. Copy your database connection details (Host, Port `5432`, Database, User, Password).

---

## Step 3: Prepare the Code Locally

Before uploading to cPanel, compile the TypeScript source code into production JavaScript.

Open PowerShell or terminal in your project root on your computer:

```powershell
# 1. Compile TypeScript to dist/ and copy views
npm run build

# 2. Verify that 'dist/' exists and contains index.js and views/
dir dist
```

### What to Upload:
Prepare a `.zip` archive containing the following folders and files:
- ✅ `dist/` (compiled code & views)
- ✅ `public/` (static assets: images, logos, banners)
- ✅ `uploads/` (media storage folder)
- ✅ `app.js` (cPanel startup wrapper)
- ✅ `package.json`
- ✅ `package-lock.json`
- ✅ `.env.example`

### What NOT to Upload:
- ❌ `node_modules/` (Do **NOT** upload this — you will install dependencies on the server to prevent OS incompatibility)
- ❌ `src/` (Optional; not needed in production since `dist/` is used)
- ❌ `.git/` (Large and unnecessary)
- ❌ Local `.env` (Never upload passwords in a zip; create it securely on cPanel)

> **Quick Zip Command (PowerShell):**
> ```powershell
> Compress-Archive -Path dist, public, uploads, app.js, package.json, package-lock.json, .env.example -DestinationPath backend-deploy.zip -Force
> ```

---

## Step 4: Create the Node.js App in cPanel

1. In cPanel, search for **Setup Node.js App** (under the *Software* section) and open it.
2. Click the **Create Application** button.
3. Fill in the form fields:
   - **Node.js version:** Select **20.x** (or **18.x** / highest stable version available).
   - **Application mode:** Select **Production**.
   - **Application root:** Enter the directory where files will live (e.g. `api_backend` or `solutionbridge-backend`).
   - **Application URL:** Select your subdomain (e.g. `api.solutionbridge.net`).
   - **Application startup file:** Enter `app.js` (or `dist/index.js`).
   - **Passenger log file:** (Optional) `passenger.log`.
4. Click **Create** at the top right.
5. The application will be created and initially started with a default template. Click **Stop App** for now.
6. At the top of the page, note the command displayed to enter the virtual environment, for example:
   ```bash
   source /home/username/nodevenv/api_backend/20/bin/activate && cd /home/username/api_backend
   ```
   *(Keep this command handy; you will use it in Step 7).*

---

## Step 5: Upload Files via cPanel File Manager

1. In cPanel, open **File Manager**.
2. Navigate to your Application Root directory (e.g., `/home/username/api_backend`).
3. If there is a default `app.js` generated by cPanel, delete it.
4. Click **Upload** in the top menu and upload `backend-deploy.zip`.
5. Once uploaded, right-click `backend-deploy.zip` and select **Extract**.
6. Verify your folder structure looks like this:
   ```text
   /home/username/api_backend/
   ├── app.js
   ├── dist/
   │   ├── index.js
   │   └── views/
   ├── public/
   │   └── assets/
   ├── uploads/
   ├── package.json
   └── package-lock.json
   ```

---

## Step 6: Configure `.env` on cPanel

1. In the File Manager inside your app folder, click **+ File** to create a file named `.env`.
   *(If you cannot see dotfiles, click **Settings** at the top right of File Manager and check **Show Hidden Files (dotfiles)**).*
2. Right-click `.env` and select **Edit**.
3. Paste and customize the following production configuration:

```env
# Server Configuration
PORT=8081
NODE_ENV=production
CORS_ORIGIN=https://solutionbridge.net,https://www.solutionbridge.net,http://localhost:5173

# Database (From Step 2)
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=your_cpanel_or_neon_username
DB_PASSWORD=your_secure_db_password
DB_DATABASE=your_cpanel_or_neon_database

# Authentication Secrets (Generate long random strings)
JWT_SECRET=generate-a-strong-32-char-secret-string-here
SESSION_SECRET=generate-another-strong-32-char-secret-string

# Super Admin Login for http://api.yourdomain.com/admin/login
ADMIN_USERNAME=admin
ADMIN_PASSWORD=SetAStrongPassword123!
```
4. Click **Save Changes**.

---

## Step 7: Install Dependencies via cPanel Terminal

1. In cPanel, find and open **Terminal** (under the *Advanced* section).
   *(If Terminal is not enabled on your account, contact ExonHost support or use the "Run NPM Install" button inside "Setup Node.js App").*
2. Paste the environment activation command you copied in Step 4:
   ```bash
   source /home/username/nodevenv/api_backend/20/bin/activate && cd /home/username/api_backend
   ```
   Press `Enter`. Your prompt will now show the virtual environment name.
3. Install production dependencies:
   ```bash
   npm install --omit=dev
   ```
4. Wait for it to finish. You should see `added ... packages`.

---

## Step 8: Start & Test the Application

1. Go back to cPanel → **Setup Node.js App**.
2. Locate your app in the list and click the **Start** button (or **Restart** if already started).
3. Open your browser and test the following endpoints:
   - Health check: `https://api.yourdomain.com/health` (should return `{"status":"ok"}`)
   - API Status: `https://api.yourdomain.com/api/status`
   - Admin Login: `https://api.yourdomain.com/admin/login`
4. Log in with your `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
5. Check:
   - Overview Dashboard: `https://api.yourdomain.com/admin/analytics`
   - CMS Settings & Media: verify images load properly from `/assets/images/...`.

---

## Step 9: Enable Free SSL (HTTPS)

1. In cPanel, search for **SSL/TLS Status**.
2. Find your new subdomain (e.g. `api.solutionbridge.net`).
3. Click the checkbox next to it and click **Run AutoSSL**.
4. Within 1-2 minutes, Let's Encrypt / cPanel AutoSSL will issue a free certificate with a green lock icon.

---

## Troubleshooting & Common Issues

### Issue 1: "503 Service Unavailable" or "500 Internal Server Error"
- **Cause:** Usually a database connection error or missing environment variable in `.env`.
- **Solution:** Check the log file.
  1. In File Manager, check `passenger.log` or `stderr.log` inside your application root.
  2. Test database credentials by running:
     ```bash
     node -e "require('dotenv').config(); const { Client } = require('pg'); const c = new Client({ host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USERNAME, password: process.env.DB_PASSWORD, database: process.env.DB_DATABASE }); c.connect().then(() => console.log('DB Connected!')).catch(e => console.error(e.message));"
     ```

### Issue 2: Changes don't reflect after editing code or `.env`
- **Cause:** Phusion Passenger caches running processes in memory.
- **Solution:** 
  - Go to **Setup Node.js App** and click **Restart**.
  - Or run: `touch tmp/restart.txt` inside your application directory.

### Issue 3: Images in the Admin Panel fail to show
- **Cause:** The `public/assets` folder is missing.
- **Solution:** Make sure you uploaded the `public/` directory so that `/assets/images/...` exists on disk.

### Issue 4: ExonHost cPanel has no PostgreSQL in the menu
- **Cause:** Many entry-level shared hosting packages only enable MySQL.
- **Solution:** Use **[Neon.tech](https://neon.tech)** (free tier). Set `DB_HOST`, `DB_PORT=5432`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` in your `.env` to point to your Neon database instance. TypeORM will connect over SSL seamlessly.

---

🎉 **Congratulations!** Your Node.js backend is now deployed, connected to PostgreSQL, and serving both the API and the Admin Panel.
