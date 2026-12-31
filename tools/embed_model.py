"""Вшиває model.json в index.html як window.TCO_MODEL.

Модель редагують у model.json: там одна клітинка на рядок, і зміни видно в diff.
Застосунок лишається одним HTML-файлом, тож після правки модель треба вшити:
    python tools/embed_model.py
tests/model_test.js перевіряє, що копія в index.html збігається з model.json.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEAD, TAIL = '<script>window.TCO_MODEL=', ';</script>'


def main():
    with open(os.path.join(ROOT, 'model.json'), encoding='utf-8') as f:
        model = json.load(f)
    body = json.dumps(model, ensure_ascii=False, separators=(',', ':'))
    if '</' in body:
        sys.exit('model.json містить «</»: це закрило б <script> в index.html')
    path = os.path.join(ROOT, 'index.html')
    with open(path, encoding='utf-8') as f:
        html = f.read()
    i = html.index(HEAD) + len(HEAD)
    j = html.index(TAIL, i)
    new = html[:i] + body + html[j:]
    if new == html:
        print('index.html уже містить цю модель')
        return
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(new)
    print('Модель вшито в index.html')


if __name__ == '__main__':
    main()
