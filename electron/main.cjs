const { app, BrowserWindow, Menu } = require('electron')
const path = require('node:path')

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 360,
    minHeight: 480,
    title: 'Chat UI',
    autoHideMenuBar: true,
    backgroundColor: '#19231e',
    icon: path.join(__dirname, '../assets/icon.png'),
  })

  if (process.env.CHAT_UI_DEV_URL && !app.isPackaged) {
    void window.loadURL(process.env.CHAT_UI_DEV_URL)
  } else {
    void window.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
