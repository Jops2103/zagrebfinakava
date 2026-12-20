"""Run from the repository root after editing styles.css or script.js."""
from pathlib import Path
import re

css = Path('styles.css').read_text()
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
css = re.sub(r'\s+', ' ', css)
css = re.sub(r'\s*([{};])\s*', r'\1', css)
Path('styles.min.css').write_text(css.strip()+'\n')

# Retain line breaks for ASI and preserve multiline template literals.
lines = []
template = False
for line in Path('script.js').read_text().splitlines():
    if not template and (not line.strip() or line.lstrip().startswith('//')):
        continue
    lines.append(line if template else line.lstrip())
    if line.count(chr(96)) % 2:
        template = not template
Path('script.min.js').write_text('\n'.join(lines)+'\n')
