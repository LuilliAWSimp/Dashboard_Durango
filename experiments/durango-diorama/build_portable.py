"""Build the self-contained local browser demo from the three source files."""
from pathlib import Path
root = Path(__file__).resolve().parent
html = (root/'index.html').read_text(encoding='utf-8')
css = (root/'styles.css').read_text(encoding='utf-8')
cat = (root/'catalog.js').read_text(encoding='utf-8').replace('export const ', 'const ')
app = (root/'app.js').read_text(encoding='utf-8').replace("import { equipment, status, statusText, fmt } from './catalog.js';", '')
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n'+css+'\n</style>')
html = html.replace('<script type="module" src="app.js"></script>', '<script type="module">\n'+cat+'\n'+app+'\n</script>')
(root/'Abrir Diorama Durango.html').write_text(html, encoding='utf-8')
