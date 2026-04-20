export const environment = {
  production: false,
  useEmulators: true,
  emulators: {
    auth: {
      host: '127.0.0.1',
      port: 9099,
    },
    firestore: {
      host: '127.0.0.1',
      port: 8080,
    },
    storage: {
      host: '127.0.0.1',
      port: 9199,
    },
    functions: {
      host: '127.0.0.1',
      port: 5001,
    },
  },
  firebase: {
    apiKey: 'demo-api-key',
    authDomain: 'demo-uvbunny.firebaseapp.com',
    projectId: 'demo-uvbunny',
    storageBucket: 'demo-uvbunny.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:000000000000',
  },
} as const;
