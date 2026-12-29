const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

if (!apiBaseUrl) {
  throw new Error(
    'EXPO_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env.local and restart `npx expo start -c`.'
  );
}

// Release builds (EAS preview / production) only talk to the backend over HTTPS: the bearer
// token and every record travel in these requests. Plain HTTP is allowed only in a development
// bundle (`npx expo start`), for a local backend on the machine or the LAN.
if (!__DEV__ && !/^https:\/\//i.test(apiBaseUrl)) {
  throw new Error('EXPO_PUBLIC_API_BASE_URL must use https:// in release builds.');
}

export const env = {
  apiBaseUrl: apiBaseUrl.replace(/\/+$/, ''),
};
