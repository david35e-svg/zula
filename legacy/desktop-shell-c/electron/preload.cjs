const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('zulaDesktop', Object.freeze({ platform: process.platform }));
