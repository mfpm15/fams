// Netlify menganggap setiap ekspor di sini sebagai nama peristiwa, jadi aturannya ada di rule.js.
import { apiRedirect } from "./rule.js";

export const onPreBuild = ({ netlifyConfig, utils }) => {
  try {
    netlifyConfig.redirects.unshift(apiRedirect(process.env));
  } catch (error) {
    utils.build.failBuild(error.message);
  }
};
