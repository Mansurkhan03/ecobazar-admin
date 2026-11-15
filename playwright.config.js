import { defineConfig } from '@playwright/test'
export default defineConfig({
 use:{baseURL:'http://127.0.0.1:5194',launchOptions:{executablePath:process.env.CHROME_BIN}},
 webServer:{command:'npx vite --host 127.0.0.1 --port 5194 --strictPort',url:'http://127.0.0.1:5194',env:{VITE_API_URL:'/api'}}
})
