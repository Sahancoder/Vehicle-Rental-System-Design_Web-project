# Windows Localhost Setup Guide

## Prerequisites
- Windows 10 or Windows 11
- Node.js v20+ (`node -v`)
- npm v10+ (`npm -v`)
- Git for Windows (`git --version`)

## First-Time Setup
1. Clone or unzip DriveGo into a folder on your PC (spaces in folder paths are fully supported).
2. Double-click **`SETUP.bat`**.
3. Wait for dependencies, `.env` secret generation, Prisma SQLite migration, and demonstration seeding to finish.
4. Open **`.local/demo-accounts.txt`** to see your locally generated Admin and Customer demo passwords.
5. Double-click **`START.bat`** to start SOAP (`:5001`), REST (`:5000`), and Frontend (`:5173`).
6. Double-click **`STOP.bat`** when finished (terminates only DriveGo PIDs tracked in `.runtime/pids.json`).
