export const clientConfig = {
  serverUrl:
    import.meta.env.VITE_GAME_SERVER_URL ||
    (import.meta.env.DEV
      ? `${location.protocol}//${location.hostname}:2567`
      : location.origin),
  debug:
    import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEBUG_PANEL !== "false",
};
