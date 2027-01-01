import { defineConfig } from '@playwright/test';
const port = Number(process.env.PORT || 4189);
export default defineConfig({
  testDir: '.', testMatch: 'network.spec.mjs', timeout: 180000, workers: 1, reporter: 'list',
  use: { baseURL:'http://127.0.0.1:'+port, launchOptions:{
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  }},
  webServer:{ command:'node serve.mjs',env:{PORT:String(port),EXPLORER_DIR:process.env.EXPLORER_DIR||'_dist'},
    url:'http://127.0.0.1:'+port, timeout:20000}
});
