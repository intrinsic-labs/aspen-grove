import appJson from '../app.json';

/**
 * LM Studio serves plain HTTP on the local network. Android refuses that in
 * release builds unless the manifest allows it, while debug builds always
 * work, so only this check catches the setting going missing.
 */
test('release builds may reach LM Studio over plain HTTP on Android', () => {
  const plugins = appJson.expo.plugins as unknown[];
  const entry = plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-build-properties'
  ) as [string, { android?: { usesCleartextTraffic?: boolean } }];
  expect(entry[1].android?.usesCleartextTraffic).toBe(true);
});
