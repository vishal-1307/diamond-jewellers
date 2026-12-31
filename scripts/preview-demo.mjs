import {spawn} from 'node:child_process';
import {demoEnabled} from './demo-guard.mjs';
import {readFileSync} from 'node:fs';
import path from 'node:path';
if(process.env.DJ_LOCAL_DEMO!=='1')throw new Error('Set DJ_LOCAL_DEMO=1 explicitly.');
const env={...process.env,DJ_DEMO_BUILD_HELPER:'1',ASTRO_TELEMETRY_DISABLED:'1'};demoEnabled(env);
const astroBin=path.join('node_modules/astro',JSON.parse(readFileSync('node_modules/astro/package.json','utf8')).bin.astro);
const child=spawn(process.execPath,[astroBin,'preview','--host','127.0.0.1','--port','4323'],{env,stdio:'inherit'});
child.on('exit',code=>process.exit(code??1));
