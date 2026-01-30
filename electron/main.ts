import { app, BrowserWindow, ipcMain } from 'electron'
import * as path from 'path'
import { startServer } from './server'

let mainWindow: BrowserWindow | null = null
let serverPort: number = 3001

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    show: false, // Don't show until ready
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: false,
    },
    titleBarStyle: 'default',
    backgroundColor: '#ffffff',
  })

  const isDev = !app.isPackaged
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000')
    mainWindow.webContents.openDevTools()
  } else {
    // In production, load from Express server that serves static files
    mainWindow.loadURL(`http://localhost:${serverPort}`)
  }

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  // Start the Express backend server first
  startServer(serverPort).then((port) => {
    serverPort = port
    console.log(`Backend server started on port ${port}`)

    // Create window after server starts in production, or immediately in dev
    const isDev = !app.isPackaged
    if (!isDev) {
      createWindow()
    }
  }).catch((err) => {
    console.error('Failed to start backend server:', err)
  })

  // In development, create window immediately
  const isDev = !app.isPackaged
  if (isDev) {
    createWindow()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// IPC handlers for communication between renderer and main process
ipcMain.handle('get-api-port', () => {
  return serverPort
})

ipcMain.handle('get-app-version', () => {
  return app.getVersion()
})

ipcMain.handle('app-path', () => {
  return app.getAppPath()
})

ipcMain.handle('user-data-path', () => {
  return app.getPath('userData')
})
