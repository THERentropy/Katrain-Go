export interface AndroidFileSaveResult {
  path: string;
  uri?: string;
}

interface AndroidFileSaverPlugin {
  saveText: (args: { filename: string; content: string }) => Promise<AndroidFileSaveResult>;
}

const getAndroidFileSaverPlugin = (): AndroidFileSaverPlugin | null => {
  if (typeof window === 'undefined') return null;
  const capacitor = (window as unknown as {
    Capacitor?: { Plugins?: Record<string, AndroidFileSaverPlugin> };
  }).Capacitor;
  return capacitor?.Plugins?.AndroidFileSaver ?? null;
};

export const isAndroidFileSaverAvailable = (): boolean => Boolean(getAndroidFileSaverPlugin());

/** Saves text through the Android bridge, or returns null in a browser/PWA. */
export const saveTextToAndroidDownloads = async (
  filename: string,
  content: string
): Promise<AndroidFileSaveResult | null> => {
  const plugin = getAndroidFileSaverPlugin();
  if (!plugin) return null;
  return plugin.saveText({ filename, content });
};
