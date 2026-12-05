import json
src='src/index.js'
s=open(src,encoding='utf-8').read()
ui={k:open('ui/'+f,encoding='utf-8').read() for k,f in [('/', 'index.html'),('/index.html','index.html'),('/style.css','style.css'),('/app.js','app.js'),('/favicon.svg','favicon.svg')]}
types={'/':'text/html; charset=utf-8','/index.html':'text/html; charset=utf-8','/style.css':'text/css; charset=utf-8','/app.js':'application/javascript; charset=utf-8','/favicon.svg':'image/svg+xml'}
lines=['const ASSETS = {']
for k in ['/','/index.html','/style.css','/app.js','/favicon.svg']:
    lines.append("  %s: { type: '%s', body: %s }," % (json.dumps(k), types[k], json.dumps(ui[k], ensure_ascii=True)))
lines.append('};')
new='\n'.join(lines)
i=s.index('const ASSETS = ')
j=s.index('\n};', i)+len('\n};')
s=s[:i]+new+s[j:]
open(src,'w',encoding='utf-8').write(s)
print('assets rebuilt', len(s))
