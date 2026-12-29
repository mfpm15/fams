// Membentuk aturan proxy bertanda tangan saat build. Dua variabel di Netlify:
//   API_ORIGIN        alamat https server catatan, tanpa garis miring di akhir
//   PWA_PROXY_SECRET  rahasia yang sama dengan PWA_PROXY_SECRET di .env server
export function apiRedirect(env) {
  const origin = (env.API_ORIGIN || "").trim().replace(/\/+$/, "");
  if (!/^https:\/\/[^/\s]+$/.test(origin)) throw new Error("API_ORIGIN belum diisi atau bukan alamat https.");
  if ((env.PWA_PROXY_SECRET || "").length < 32) throw new Error("PWA_PROXY_SECRET belum diisi (minimal 32 karakter).");
  return { from: "/api/*", to: `${origin}/api/:splat`, status: 200, force: true, signed: "PWA_PROXY_SECRET" };
}

export const onPreBuild = ({ netlifyConfig, utils }) => {
  try {
    netlifyConfig.redirects.unshift(apiRedirect(process.env));
  } catch (error) {
    utils.build.failBuild(error.message);
  }
};
