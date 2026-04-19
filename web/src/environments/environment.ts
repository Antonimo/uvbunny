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
  },
  firebase: {
    apiKey: 'AIzaSyAZkBOpopgAcLssvH53MkmJMjz4Y1g1qa8',
    authDomain: 'uvbunny-f0974.firebaseapp.com',
    projectId: 'uvbunny-f0974',
    storageBucket: 'uvbunny-f0974.firebasestorage.app',
    messagingSenderId: '158118084670',
    appId: '1:158118084670:web:6ce7075aadcac18e87516f',
    measurementId: 'G-6XL1TTFJ4L',
  },
} as const;
