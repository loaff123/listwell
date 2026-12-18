/* Keep the double-click demo and the public CSV fixture in sync. */
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const csv = read('examples/studio-enquiries.csv');
const data = 'globalThis.ListwellSample = ' + JSON.stringify(csv).replace(/</g,'\\u003c') + ';\n';
fs.writeFileSync(path.join(__dirname,'src/sample.js'),data);
const page = read('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">',() => '<style>\n' + read('src/style.css') + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,name) => '<script>\n' + read(name).replace(/<\/script/gi,'<\\/script') + '\n</script>');
fs.mkdirSync(path.join(__dirname,'dist'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'dist/Listwell.html'),page);
