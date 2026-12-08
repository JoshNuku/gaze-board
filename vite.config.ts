import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// `npm run phone` serves over HTTPS on the local network: phones only allow the camera on secure pages.
const phone = process.env.GB_PHONE === "1";

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(phone ? [basicSsl()] : [])],
  server: { port: 5199, strictPort: true, host: phone ? true : undefined },
});
