declare module "@sqlite.org/sqlite-wasm" {
  const sqlite3InitModule: (config?: Record<string, unknown>) => Promise<any>;
  export default sqlite3InitModule;
}
