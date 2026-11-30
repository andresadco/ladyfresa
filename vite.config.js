import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon-192.png", "icon-512.png", "logo-blanco.png", "logo-vino.png", "mascota-hola.png"],
      manifest: {
        name: "Lady Fresa - Gastos",
        short_name: "Lady Fresa",
        description: "Control de gastos Lady Fresa",
        theme_color: "#A6182E",
        background_color: "#FDF6F7",
        display: "standalone",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" }
        ]
      }
    })
  ]
});
