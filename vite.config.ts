import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, (process as any).cwd(), '');

  // Default fallbacks if .env is missing (for local dev convenience)
  if (!env.API_KEY) process.env.API_KEY = "AIzaSyBioTm-POPW90gauUojWMD_vE1IC_T9SLk";
  if (!env.VITE_UNIBLOCK_API_KEY) process.env.VITE_UNIBLOCK_API_KEY = "e8pdi2TArntr5NFDAMvwVH3Lv70fb7CW2M-KSP72k2k";
  if (!env.ETH_RPC_URL) process.env.ETH_RPC_URL = "https://mainnet.infura.io/v3/dd1af500808440899e9dff2f81fef10b";

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    define: {
      'process.env': JSON.stringify(env)
    }
  };
});