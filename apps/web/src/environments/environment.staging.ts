export const environment = {
  production: true,
  useEmulators: false,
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
    apiKey: 'AIzaSyC1HmGslNwfb7n1-ztTB0LvnVBo1cmaJRY',
    authDomain: 'uvbunny-staging.firebaseapp.com',
    projectId: 'uvbunny-staging',
    storageBucket: 'uvbunny-staging.firebasestorage.app',
    messagingSenderId: '977292438271',
    appId: '1:977292438271:web:03bffd68236cf981e13aca',
  },
} as const;
