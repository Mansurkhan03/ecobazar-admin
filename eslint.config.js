import vue from 'eslint-plugin-vue'
export default [{ignores:['dist/**','node_modules/**','test-results/**']},...vue.configs['flat/essential'],{rules:{'vue/multi-word-component-names':'off','vue/require-v-for-key':'off'}}]
