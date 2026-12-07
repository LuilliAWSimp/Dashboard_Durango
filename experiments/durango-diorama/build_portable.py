"""Generate local demo and same-origin Vite public page from identical sources."""
from pathlib import Path
root = Path(__file__).resolve().parent
html = (root/'index.html').read_text(encoding='utf-8')
css = (root/'styles.css').read_text(encoding='utf-8')
cat = '\n'.join(line for line in (root/'catalog.js').read_text(encoding='utf-8').splitlines() if not line.startswith(('export const status =','export const statusText ='))).replace('export const ', 'const ')
live = (root/'live.js').read_text(encoding='utf-8').replace('export const ', 'const ').replace('export function ', 'function ')
history = (root/'history.js').read_text(encoding='utf-8').replace('export const ', 'const ').replace('export function ', 'function ')
overview = (root/'overview.js').read_text(encoding='utf-8').replace('export const ', 'const ').replace('export function ', 'function ')
performance = (root/'performance.js').read_text(encoding='utf-8').replace('export const ', 'const ').replace('export function ', 'function ')
walk = (root/'walk.js').read_text(encoding='utf-8').replace('export const ', 'const ').replace('export function ', 'function ')
app = '\n'.join(line for line in (root/'app.js').read_text(encoding='utf-8').splitlines() if not line.startswith('import '))
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n'+css+'\n</style>')
html = html.replace('<script type="module" src="app.js"></script>', '<script type="module">\n'+cat+'\n'+live+'\n'+history+'\n'+overview+'\n'+performance+'\n'+walk+'\n'+app+'\n</script>')
(root/'Abrir Diorama Durango.html').write_text(html, encoding='utf-8')
public = root.parents[1]/'frontend'/'public'/'diorama'/'index.html'
public.parent.mkdir(parents=True,exist_ok=True)
public.write_text(html.replace('data-default-source="demo"','data-default-source="live"',1), encoding='utf-8')
