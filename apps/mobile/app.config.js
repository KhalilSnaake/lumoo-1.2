// Complète app.json. Android bloque le HTTP en clair dans un APK : on l'autorise pour les builds
// de test (« development », « preview »), qui parlent à l'API du PC (http://<IP>:8091).
// Jamais pour « production », qui doit utiliser une adresse https.
module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE;
  if (profile === "production") return config;

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
    ],
  };
};
