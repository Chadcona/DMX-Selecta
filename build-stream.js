'use strict';
const fs=require('node:fs');
const path=require('node:path');
const show=require('./examples/mirrored-dnb.json');
const template=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const page=template.replace('</html>',()=>`
<script src="tempo-grid.js"></script><script src="reactive.js"></script><script src="stream-analysis.js"></script>
<script>const streamShow=${JSON.stringify(show).replaceAll('<','\\u003c')}</script>
<script src="live-input.js"></script><script src="stream-player.js"></script></html>`);
fs.writeFileSync(path.join(__dirname,'Stream.local.html'),page);
console.log('Open Stream.local.html and choose a local audio file.');
