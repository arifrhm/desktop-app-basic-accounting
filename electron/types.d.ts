// Global type definitions for Electron APIs
declare global {
  interface Window {
    electronAPI: {
      getApiPort: () => Promise<number>
      getAppVersion: () => Promise<string>
      getAppPath: () => Promise<string>
      getUserDataPath: () => Promise<string>
      on: (channel: string, callback: (...args: any[]) => void) => void
      removeListener: (channel: string, callback: (...args: any[]) => void) => void
    }
  }
}

export {}
