import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({define:{__VUE_OPTIONS_API__:false},plugins:[vue()]})
